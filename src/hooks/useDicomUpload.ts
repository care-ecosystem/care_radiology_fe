import { useState } from "react";
import { apis } from "@/apis";
import { DicomIdentifiers } from "@/types/dicomUpload";
import { shouldGzipUploads } from "@/utils/pluginConfig";
import { readDicomIdentifiers } from "@/utils/dicomHeader";
import {
  createUploadBatches,
  createValidateRequests,
  describeRequestError,
  DicomUploadBatch,
  getUploadErrorKey,
  getValidateErrorKey,
  gzipFile,
  ReadableDicomFile,
  runWithLimit,
} from "@/utils/dicomUpload";

const PARALLEL_READS = 8;
const PARALLEL_BATCHES = 2;
const RETRY_DELAYS_MS = [2_000, 5_000, 10_000];

export type DicomFileStatus =
  | "checking"
  // Its header was read, so it can be validated.
  | "checked"
  | "unreadable"
  | "validating"
  | "validated"
  // Did not pass validation, so it cannot be uploaded.
  | "invalid"
  | "uploading"
  | "success"
  // The upload failed, so it can be uploaded again.
  | "failed"
  // Refused during the upload, so it cannot be uploaded again.
  | "rejected"
  | "duplicate";

export interface DicomFile {
  id: string;
  name: string;
  file: File;
  status: DicomFileStatus;
  /** Translation key of the reason a file was not uploaded. */
  errorKey?: string;
  /** Read from the file's header when it is checked. */
  identifiers?: DicomIdentifiers;
  /** Stays set once the file is uploaded, unlike the `validated` status. */
  passedValidation?: boolean;
}

export interface DicomUploadSummary {
  success: number;
  duplicate: number;
  /** Failed and rejected files. */
  failed: number;
  statusUpdateFailed: boolean;
}

type FileOutcome = Pick<DicomFile, "status" | "errorKey">;

export const isValidatable = (file: DicomFile) => file.status === "checked";

export const isUploadable = (file: DicomFile) =>
  file.status === "validated" || file.status === "failed";

const fileKey = (studyUid: string, sopInstanceUid: string) =>
  `${studyUid}/${sopInstanceUid}`;

export function useDicomUpload({
  patientId,
  encounterId,
  serviceRequestId,
  accessionNumber,
}: {
  patientId: string;
  encounterId: string;
  serviceRequestId?: string;
  accessionNumber?: string | null;
}) {
  const [files, setFiles] = useState<DicomFile[]>([]);
  const [phase, setPhase] = useState<
    "idle" | "checking" | "validating" | "uploading"
  >("idle");
  const [progress, setProgress] = useState(0);

  const updateFiles = (changes: Map<string, Partial<DicomFile>>) => {
    if (changes.size === 0) return;
    setFiles((prev) =>
      prev.map((file) => {
        const change = changes.get(file.id);
        return change ? { ...file, errorKey: undefined, ...change } : file;
      }),
    );
  };

  /** Adds the files to the list and reads their headers. */
  const addFiles = async (added: File[]) => {
    const newFiles = added.map((file) => ({
      id: crypto.getRandomValues(new Uint32Array(2)).join("-"),
      name: file.name,
      file,
      status: "checking" as const,
    }));
    setFiles((prev) => [...prev, ...newFiles]);
    setProgress(0);
    setPhase("checking");
    try {
      const identifiersById = new Map<string, DicomIdentifiers | null>();
      await runWithLimit(newFiles, PARALLEL_READS, async ({ id, file }) => {
        identifiersById.set(id, await readDicomIdentifiers(file));
        setProgress(Math.floor((identifiersById.size / newFiles.length) * 100));
      });

      const seen = new Set(
        files.flatMap(({ identifiers }) =>
          identifiers
            ? [fileKey(identifiers.studyUid, identifiers.sopInstanceUid)]
            : [],
        ),
      );
      const changes = new Map<string, Partial<DicomFile>>();
      for (const { id } of newFiles) {
        const identifiers = identifiersById.get(id);
        if (!identifiers) {
          changes.set(id, {
            status: "unreadable",
            errorKey: getUploadErrorKey("file_unreadable"),
          });
          continue;
        }
        const key = fileKey(identifiers.studyUid, identifiers.sopInstanceUid);
        changes.set(
          id,
          seen.has(key)
            ? {
                status: "duplicate",
                errorKey: "dicom_error_duplicate_in_selection",
              }
            : { status: "checked", identifiers },
        );
        seen.add(key);
      }
      updateFiles(changes);
    } finally {
      setPhase("idle");
    }
  };

  /**
   * Validates the checked files. When a request fails, resolves to the reason's
   * translation key, and its files stay checked so they can be validated again.
   */
  const validate = async () => {
    const readable = files.flatMap((file): ReadableDicomFile[] =>
      isValidatable(file) && file.identifiers
        ? [{ id: file.id, file: file.file, ...file.identifiers }]
        : [],
    );
    updateFiles(
      new Map(readable.map(({ id }) => [id, { status: "validating" }])),
    );
    setProgress(0);
    setPhase("validating");
    try {
      const idByKey = new Map(
        readable.map(({ id, studyUid, sopInstanceUid }) => [
          fileKey(studyUid, sopInstanceUid),
          id,
        ]),
      );
      const notValidated = new Set(readable.map(({ id }) => id));

      try {
        for (const studies of createValidateRequests(
          readable,
          accessionNumber,
        )) {
          const { errors, duplicates } = await apis.imagingStudy.validate(
            patientId,
            {
              encounter_id: encounterId,
              service_request_id: serviceRequestId,
              studies,
            },
          );
          const errorKeyByStudy = new Map(
            errors.map(({ study_uid, type, msg }) => [
              study_uid,
              getUploadErrorKey(type, msg),
            ]),
          );
          const duplicateUids = new Set(duplicates);
          const changes = new Map<string, Partial<DicomFile>>();
          for (const study of studies) {
            const errorKey = errorKeyByStudy.get(study.study_uid);
            for (const uid of study.sop_instance_uids) {
              const id = idByKey.get(fileKey(study.study_uid, uid));
              if (!id) continue;
              notValidated.delete(id);
              if (errorKey) {
                changes.set(id, { status: "invalid", errorKey });
              } else if (duplicateUids.has(uid)) {
                changes.set(id, {
                  status: "duplicate",
                  errorKey: "dicom_error_duplicate",
                });
              } else {
                changes.set(id, { status: "validated", passedValidation: true });
              }
            }
          }
          updateFiles(changes);
          setProgress(
            Math.floor((1 - notValidated.size / readable.length) * 100),
          );
        }
      } catch (error) {
        const errorKey = getValidateErrorKey(error);
        updateFiles(
          new Map(
            [...notValidated].map((id) => [id, { status: "checked", errorKey }]),
          ),
        );
        return errorKey;
      }
    } finally {
      setPhase("idle");
    }
  };

  /** Uploads the validated files, and those whose upload failed. */
  const upload = async (): Promise<DicomUploadSummary> => {
    const toSend = files.flatMap((file): ReadableDicomFile[] =>
      isUploadable(file) && file.identifiers
        ? [{ id: file.id, file: file.file, ...file.identifiers }]
        : [],
    );
    const outcomes = new Map<string, FileOutcome>();
    let statusUpdate: Promise<boolean> | undefined;

    const setOutcomes = (ids: string[], outcome: FileOutcome) => {
      ids.forEach((id) => outcomes.set(id, outcome));
      updateFiles(new Map(ids.map((id) => [id, outcome])));
    };

    const uploadFiles = async () => {
      const gzip = shouldGzipUploads();
      const rejectedStudies = new Map<string, string>();

      const totalSize = toSend.reduce((sum, { file }) => sum + file.size, 0);
      const sentSizes = new Map<DicomUploadBatch, number>();
      const reportProgress = (batch: DicomUploadBatch, fraction: number) => {
        const size = batch.files.reduce((sum, { file }) => sum + file.size, 0);
        // A retried batch starts again from 0, which should not be shown.
        sentSizes.set(
          batch,
          Math.max(sentSizes.get(batch) ?? 0, size * fraction),
        );
        const sent = [...sentSizes.values()].reduce((sum, n) => sum + n, 0);
        setProgress(Math.floor((sent / totalSize) * 100));
      };

      const sendBatch = async (batch: DicomUploadBatch) => {
        let remaining = batch.files;
        for (let attempt = 0; remaining.length > 0; attempt++) {
          const studyErrorKey = rejectedStudies.get(batch.studyUid);
          if (studyErrorKey) {
            setOutcomes(
              remaining.map(({ id }) => id),
              { status: "rejected", errorKey: studyErrorKey },
            );
            return;
          }
          setOutcomes(
            remaining.map(({ id }) => id),
            { status: "uploading" },
          );
          const canRetry = attempt < RETRY_DELAYS_MS.length;
          const sending = remaining;
          const retry: ReadableDicomFile[] = [];

          try {
            const contents = gzip
              ? await Promise.all(sending.map(({ file }) => gzipFile(file)))
              : sending.map(({ file }) => file);
            const { results } = await apis.imagingStudy.upload(
              patientId,
              {
                encounter_id: encounterId,
                service_request_id: serviceRequestId,
                study_uid: batch.studyUid,
                files: sending.map(({ file }, index) => ({
                  name: file.name,
                  content: contents[index],
                })),
              },
              (fraction) => reportProgress(batch, fraction),
            );

            const resultByIndex = new Map(
              results.map((result) => [result.index, result]),
            );
            const stored: string[] = [];
            sending.forEach((file, index) => {
              const result = resultByIndex.get(index);
              if (result?.status === "stored") {
                stored.push(file.id);
                return;
              }
              const error = result?.error;
              const errorKey = getUploadErrorKey(error?.type, error?.msg);
              if (
                error?.type === "duplicate" ||
                error?.type === "duplicate_in_request"
              ) {
                setOutcomes([file.id], {
                  status: "duplicate",
                  errorKey: "dicom_error_duplicate",
                });
              } else if (error?.retryable && canRetry) {
                retry.push(file);
              } else {
                setOutcomes([file.id], {
                  status: error?.retryable ? "failed" : "rejected",
                  errorKey,
                });
              }
            });
            setOutcomes(stored, { status: "success" });

            if (stored.length > 0 && serviceRequestId && !statusUpdate) {
              statusUpdate = apis.imagingStudy
                .updateStatus(patientId, serviceRequestId, {
                  status: "in_progress",
                })
                .then(
                  () => true,
                  () => false,
                );
            }
          } catch (error) {
            const { errorKey, retryable, rejectsStudy } =
              describeRequestError(error);
            if (rejectsStudy) {
              rejectedStudies.set(batch.studyUid, errorKey);
            }
            if (retryable && canRetry) {
              retry.push(...sending);
            } else {
              setOutcomes(
                sending.map(({ id }) => id),
                { status: rejectsStudy ? "rejected" : "failed", errorKey },
              );
            }
          }

          remaining = retry;
          if (remaining.length > 0) {
            await new Promise((resolve) =>
              setTimeout(resolve, RETRY_DELAYS_MS[attempt]),
            );
          }
        }
        reportProgress(batch, 1);
      };

      await runWithLimit(
        createUploadBatches(toSend),
        PARALLEL_BATCHES,
        sendBatch,
      );
    };

    setProgress(0);
    setPhase("uploading");
    try {
      await uploadFiles();
      const statuses = [...outcomes.values()].map(({ status }) => status);
      const count = (status: DicomFileStatus) =>
        statuses.filter((value) => value === status).length;
      return {
        success: count("success"),
        duplicate: count("duplicate"),
        failed: count("failed") + count("rejected"),
        statusUpdateFailed: (await statusUpdate) === false,
      };
    } finally {
      setPhase("idle");
    }
  };

  return { files, addFiles, validate, upload, phase, progress };
}
