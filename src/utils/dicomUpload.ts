import { APIError } from "@/apis/request";
import { DicomIdentifiers, StudyValidateRequest } from "@/types/dicomUpload";

// The backend's limits (care_radiology/constants.py).
const BATCH_MAX_FILES = 20;
const BATCH_MAX_SIZE = 50 * 1024 * 1024;
const VALIDATE_MAX_STUDIES = 2;
const VALIDATE_MAX_SOP_INSTANCES = 20_000;

export interface ReadableDicomFile extends DicomIdentifiers {
  id: string;
  file: File;
}

export interface DicomUploadBatch {
  studyUid: string;
  files: ReadableDicomFile[];
}

/** Splits the files into batches of one study. A larger file is sent alone. */
export function createUploadBatches(
  files: ReadableDicomFile[],
): DicomUploadBatch[] {
  const batches: DicomUploadBatch[] = [];
  for (const [studyUid, studyFiles] of groupByStudy(files)) {
    let batch: DicomUploadBatch | null = null;
    let size = 0;
    for (const file of studyFiles) {
      if (
        !batch ||
        batch.files.length >= BATCH_MAX_FILES ||
        size + file.file.size > BATCH_MAX_SIZE
      ) {
        batch = { studyUid, files: [] };
        batches.push(batch);
        size = 0;
      }
      batch.files.push(file);
      size += file.file.size;
    }
  }
  return batches;
}

/** The studies to validate, split into requests within the backend's limits. */
export function createValidateRequests(
  files: ReadableDicomFile[],
  accessionNumber?: string | null,
): StudyValidateRequest[][] {
  const requests: StudyValidateRequest[][] = [];
  let current: StudyValidateRequest[] = [];
  let count = 0;
  for (const [studyUid, studyFiles] of groupByStudy(files)) {
    // Validate takes one accession number per study. If the files disagree, the
    // matching one is sent, and the upload rejects the files that differ.
    const accessionNumbers = studyFiles.map((file) => file.accessionNumber);
    const studyAccessionNumber =
      accessionNumbers.find((value) => value && value === accessionNumber) ??
      accessionNumbers.find(Boolean) ??
      null;
    const uids = studyFiles.map((file) => file.sopInstanceUid);
    for (let start = 0; start < uids.length; ) {
      if (
        current.length >= VALIDATE_MAX_STUDIES ||
        count >= VALIDATE_MAX_SOP_INSTANCES
      ) {
        requests.push(current);
        current = [];
        count = 0;
      }
      const part = uids.slice(start, start + VALIDATE_MAX_SOP_INSTANCES - count);
      current.push({
        study_uid: studyUid,
        accession_number: studyAccessionNumber,
        sop_instance_uids: part,
      });
      count += part.length;
      start += part.length;
    }
  }
  if (current.length > 0) requests.push(current);
  return requests;
}

function groupByStudy(files: ReadableDicomFile[]) {
  const studies = new Map<string, ReadableDicomFile[]>();
  for (const file of files) {
    const study = studies.get(file.studyUid);
    if (study) study.push(file);
    else studies.set(file.studyUid, [file]);
  }
  return studies;
}

/** The gzipped file, or the file itself when gzip does not make it smaller. */
export async function gzipFile(file: File): Promise<Blob> {
  const zipped = await new Response(
    file.stream().pipeThrough(new CompressionStream("gzip")),
  ).blob();
  return zipped.size < file.size ? zipped : file;
}

/** Runs the task for each item, at most `limit` at a time. */
export async function runWithLimit<T>(
  items: T[],
  limit: number,
  task: (item: T) => Promise<void>,
) {
  let next = 0;
  const worker = async () => {
    while (next < items.length) await task(items[next++]);
  };
  await Promise.all(Array.from({ length: limit }, worker));
}

const STUDY_LINK_CONFLICT_REASONS: [prefix: string, key: string][] = [
  [
    "Study is already linked to another patient",
    "dicom_study_linked_other_patient",
  ],
  [
    "Study is already linked to this encounter without a service request",
    "dicom_study_linked_this_encounter",
  ],
  [
    "Study is already linked to a different encounter",
    "dicom_study_linked_other_encounter",
  ],
];

const ERROR_KEYS: Record<string, string> = {
  file_unreadable: "dicom_error_file_unreadable",
  file_too_large: "dicom_error_file_too_large",
  accession_number_mismatch: "dicom_error_accession_number_mismatch",
  pacs_rejected: "dicom_error_pacs_rejected",
  imaging_study_cancelled: "dicom_error_imaging_study_cancelled",
  upload_in_progress: "dicom_error_upload_in_progress",
  cleanup_in_progress: "dicom_error_upload_in_progress",
  cache_unavailable: "dicom_error_pacs_unavailable",
  pacs_unavailable: "dicom_error_pacs_unavailable",
  pacs_error: "dicom_error_pacs_unavailable",
  pacs_timeout: "dicom_error_pacs_unavailable",
};

/** The translation key that explains an error of a study or file. */
export function getUploadErrorKey(type?: string, msg?: unknown): string {
  const message = typeof msg === "string" ? msg : "";
  if (type === "study_link_conflict") {
    return (
      STUDY_LINK_CONFLICT_REASONS.find(([prefix]) =>
        message.startsWith(prefix),
      )?.[1] ?? "dicom_study_already_linked"
    );
  }
  if (type === "study_archived") {
    return message.startsWith("Study is archived under another patient")
      ? "dicom_error_study_archived_other_patient"
      : "dicom_error_study_archived";
  }
  return ERROR_KEYS[type ?? ""] ?? "dicom_error_upload_failed";
}

/** What a failed validate or upload request means for all of its files. */
export function describeRequestError(error: unknown) {
  const status = error instanceof APIError ? error.status : null;
  const data = error instanceof APIError ? error.data : null;
  const errors = (data as { errors?: unknown } | null)?.errors;
  const first = Array.isArray(errors) ? errors[0] : null;
  const type: string | undefined = first?.type;

  let errorKey = getUploadErrorKey(type, first?.msg);
  if (status === 403) errorKey = "dicom_error_no_permission";
  if (status === 413) errorKey = "dicom_error_file_too_large";

  return {
    errorKey,
    // No response (0), or a failure of the server or a proxy.
    retryable: status !== null && (status === 0 || status >= 500),
    // Every other file of the study would be rejected for the same reason.
    rejectsStudy: type === "study_link_conflict" || type === "study_archived",
  };
}

/** The translation key that explains why the validate request failed. */
export function getValidateErrorKey(error: unknown) {
  const { errorKey } = describeRequestError(error);
  return errorKey === "dicom_error_upload_failed"
    ? "dicom_error_validation_failed"
    : errorKey;
}
