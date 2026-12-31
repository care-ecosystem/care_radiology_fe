import {
  CheckCircle2,
  CircleCheck,
  XCircle,
  Clock,
  CopyX,
  Ban,
  FolderPlus,
  FilePlus,
  Info,
} from "lucide-react";
import { memo, useRef } from "react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { DialogTitle } from "@/components/ui/dialog";
import {
  DicomFile,
  DicomFileStatus,
  isUploadable,
  isValidatable,
  useDicomUpload,
} from "@/hooks/useDicomUpload";
import { cn, toast } from "@/lib/utils";
import { PLUGIN_SLUG } from "@/constants";

const getStatusIcon = (status: DicomFileStatus) => {
  switch (status) {
    case "success":
      return <CheckCircle2 className="h-5 w-5 text-green-500" />;
    case "validated":
      return <CircleCheck className="h-5 w-5 text-blue-500" />;
    case "checked":
      return <div className="h-5 w-5 rounded-full border border-gray-300" />;
    case "unreadable":
    case "invalid":
      return <Ban className="h-5 w-5 text-red-500" />;
    case "failed":
      return <XCircle className="h-5 w-5 text-red-500" />;
    case "duplicate":
      return <CopyX className="h-5 w-5 text-amber-500" />;
    case "rejected":
      return <Ban className="h-5 w-5 text-red-500" />;
    case "checking":
    case "validating":
    case "uploading":
      return <Clock className="h-5 w-5 text-blue-500 animate-pulse" />;
  }
};

const DicomFileList = memo(function DicomFileList({
  files,
}: {
  files: DicomFile[];
}) {
  const { t } = useTranslation(PLUGIN_SLUG);

  return (
    <div className="space-y-2">
      {files.map((file, index) => (
        <div
          key={file.id}
          className="flex items-center gap-3 p-2 rounded-md bg-white border border-gray-100 hover:bg-gray-50 transition"
        >
          <span className="w-10 shrink-0 text-xs font-medium text-gray-400">
            #{index + 1}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm text-gray-700">
              {file.name}
            </p>
            {file.errorKey && (
              <p
                className={cn(
                  "text-xs",
                  file.status === "duplicate"
                    ? "text-amber-600"
                    : "text-red-500",
                )}
              >
                {t(file.errorKey)}
              </p>
            )}
          </div>
          <div className="flex shrink-0 gap-3">
            {getStatusIcon(file.status)}
          </div>
        </div>
      ))}
    </div>
  );
});

export default function DicomUploader({
  patientId,
  encounterId,
  serviceRequestId,
  accessionNumber,
  onClose,
  onUploadSuccess,
  bordered = true,
}: {
  patientId: string;
  encounterId: string;
  serviceRequestId?: string;
  accessionNumber?: string | null;
  onClose: () => void;
  onUploadSuccess?: () => void;
  bordered?: boolean;
}) {
  const { files, addFiles, validate, upload, phase, progress } =
    useDicomUpload({
      patientId,
      encounterId,
      serviceRequestId,
      accessionNumber,
    });
  const isValidating = phase === "validating";
  const isUploading = phase === "uploading";
  const isChecking = phase === "checking";
  const isBusy = phase !== "idle";
  // A selection often takes one validate request, which has no progress to show.
  const hasNoProgress = isValidating && progress === 0;

  const folderInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { t } = useTranslation(PLUGIN_SLUG);
  const { t: baseTranslate } = useTranslation();

  const handleFilesPicked = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = event.target.files;
    if (!selectedFiles) return;
    const picked = Array.from(selectedFiles);
    const accepted = picked.filter((file) => {
      const name = file.name.toLowerCase();
      return name.endsWith(".dcm") || name.endsWith(".dicom");
    });
    // Lets the same files be picked again.
    event.target.value = "";
    if (accepted.length < picked.length) {
      toast.error(
        t("dicom_files_skipped_not_dcm", {
          count: picked.length - accepted.length,
        }),
      );
    }
    if (accepted.length === 0) return;
    addFiles(accepted);
  };

  const handleValidate = async () => {
    const errorKey = await validate();
    if (errorKey) toast.error(t(errorKey));
  };

  const handleSave = async () => {
    if (!files.some(isUploadable) || isBusy) return;
    const summary = await upload();

    if (summary.statusUpdateFailed) {
      toast.error(t("dicom_status_update_failed"));
    }
    if (summary.duplicate > 0) {
      toast.warning(
        t("dicom_duplicate_files_skipped", { count: summary.duplicate }),
      );
    }
    if (summary.failed > 0) {
      toast.error(
        t("dicom_upload_summary_failed", {
          failed: summary.failed,
          success: summary.success,
        }),
      );
    }
    if (summary.success > 0) {
      onUploadSuccess?.();
      toast.success(t("dicom_files_uploaded_successfully"));
    }
  };

  const countFiles = (...statuses: DicomFileStatus[]) =>
    files.filter((file) => statuses.includes(file.status)).length;
  const checkedCount = countFiles("checked");
  const unreadableCount = countFiles("unreadable");
  const validatingCount = countFiles("validating");
  const validatedCount = files.filter((file) => file.passedValidation).length;
  const validationFailedCount = countFiles("invalid");
  const uploadedCount = countFiles("success");
  const failedCount = countFiles("failed");
  const duplicateCount = countFiles("duplicate");
  const rejectedCount = countFiles("rejected");
  // Shown from the start, and until every picked file has been validated.
  const showValidate =
    files.length === 0 ||
    isChecking ||
    isValidating ||
    files.some(isValidatable);
  const isUploadDone =
    !isBusy &&
    uploadedCount > 0 &&
    uploadedCount + duplicateCount === files.length;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Card
        className={cn(
          "flex min-h-0 flex-1 flex-col bg-white",
          bordered ? "shadow-sm border border-gray-200" : "border-0 shadow-none",
        )}
      >
        <CardHeader className="flex shrink-0 flex-col items-stretch gap-3 space-y-0 p-4 pb-3 sm:flex-row sm:items-center sm:justify-between sm:p-6 sm:pb-4">
          <DialogTitle
            render={<CardTitle />}
            className="text-xl font-semibold text-gray-800"
          >
            {t("dicom_uploader")}
          </DialogTitle>
          <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
            <Button
              onClick={() => folderInputRef.current?.click()}
              disabled={isBusy}
              className="flex-1 gap-2 sm:flex-none"
              variant="outline"
            >
              <div className="flex items-center gap-2">
                <FolderPlus className="h-4 w-4 shrink-0" />
                <span className="truncate">{t("dicom_upload_folder")}</span>
              </div>
            </Button>
            <input
              ref={folderInputRef}
              type="file"
              multiple
              webkitdirectory=""
              onChange={handleFilesPicked}
              className="hidden"
              accept=".dcm,.dicom"
            />
            <Button
              onClick={() => fileInputRef.current?.click()}
              disabled={isBusy}
              className="flex-1 gap-2 sm:flex-none"
              variant="outline"
            >
              <div className="flex items-center gap-2">
                <FilePlus className="h-4 w-4 shrink-0" />
                <span className="truncate">
                  {t("dicom_upload_files_button")}
                </span>
              </div>
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              onChange={handleFilesPicked}
              className="hidden"
              accept=".dcm,.dicom"
            />
          </div>
        </CardHeader>

        {accessionNumber && (
          <div className="shrink-0 px-4 pb-3 sm:px-6 sm:pb-4">
            <div className="flex items-center gap-2 rounded-md border border-blue-200 bg-blue-50 p-3">
              <Info className="size-4 shrink-0 text-blue-600" />
              <p className="text-sm text-blue-800">
                {t("dicom_accession_number_note")}{" "}
                <span className="font-semibold">{accessionNumber}</span>
              </p>
            </div>
          </div>
        )}

        <CardContent className="flex min-h-0 flex-1 flex-col p-4 pt-0 sm:p-6 sm:pt-0">
          {files.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center text-gray-500">
              <FolderPlus className="h-16 w-16 text-gray-300 mb-4" />
              <h3 className="text-lg font-medium mb-2">
                {baseTranslate("no_files_attached")}
              </h3>
              <p className="text-sm max-w-sm text-gray-400">
                {t("dicom_upload_prompt")}
              </p>
            </div>
          ) : (
            <>
              <div className="mb-4 shrink-0 p-3 rounded-md bg-gray-50 border border-gray-100 text-sm text-gray-700 font-bold">
                {failedCount > 0 && (
                  <span className="text-red-500">
                    {t("dicom_files_failed_count", { count: failedCount })}{" "}
                  </span>
                )}
                {duplicateCount > 0 && (
                  <span className="text-amber-600">
                    {t("dicom_files_duplicate_count", {
                      count: duplicateCount,
                    })}{" "}
                  </span>
                )}
                {rejectedCount > 0 && (
                  <span className="text-red-500">
                    {t("dicom_files_rejected_count", {
                      count: rejectedCount,
                    })}{" "}
                  </span>
                )}
                {unreadableCount > 0 && (
                  <span className="text-red-500">
                    {t("dicom_files_unreadable_count", {
                      count: unreadableCount,
                    })}{" "}
                  </span>
                )}
                {checkedCount > 0 && (
                  <span className="text-gray-500">
                    {t("dicom_files_checked_count", { count: checkedCount })}{" "}
                  </span>
                )}
                {validatedCount > 0 && (
                  <span className="text-green-600">
                    {t("dicom_files_validated_count", {
                      count: validatedCount,
                    })}{" "}
                  </span>
                )}
                {validationFailedCount > 0 && (
                  <span className="text-red-500">
                    {t("dicom_files_validation_failed_count", {
                      count: validationFailedCount,
                    })}{" "}
                  </span>
                )}
                <span role="status" className="text-blue-600">
                  {isChecking && t("dicom_processing_files")}
                  {isValidating &&
                    t("dicom_validating_files", { count: validatingCount })}
                  {isUploading &&
                    t("dicom_uploading_progress", {
                      current: uploadedCount,
                      total: validatedCount,
                    })}
                  {!isBusy &&
                    validatedCount > 0 &&
                    t("dicom_files_uploaded_count", {
                      current: uploadedCount,
                      total: validatedCount,
                    })}
                </span>
                {isBusy && (
                  <div
                    role="progressbar"
                    aria-label={t(
                      isChecking
                        ? "dicom_processing_files"
                        : isValidating
                          ? "dicom_validating"
                          : "dicom_uploading",
                    )}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={hasNoProgress ? undefined : progress}
                    className="mt-2 h-2 w-full overflow-hidden rounded-full bg-gray-200"
                  >
                    <div
                      className={cn(
                        "h-full rounded-full bg-primary-600",
                        hasNoProgress ? "animate-pulse" : "transition-all",
                      )}
                      style={{ width: hasNoProgress ? "100%" : `${progress}%` }}
                    />
                  </div>
                )}
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto rounded-md border border-gray-100 bg-gray-50/40 p-3">
                <DicomFileList files={files} />
              </div>
            </>
          )}
          <div className="mt-6 flex shrink-0 flex-wrap justify-end gap-3">
            <Button
              onClick={onClose}
              size="sm"
              variant={isUploadDone ? "primary" : "outline"}
              className="flex-1 min-w-[100px] sm:flex-none"
            >
              {isUploadDone ? baseTranslate("done") : baseTranslate("cancel")}
            </Button>
            {showValidate && (
              <Button
                onClick={handleValidate}
                disabled={isBusy || !files.some(isValidatable)}
                size="sm"
                className="flex-1 min-w-[100px] sm:flex-none"
              >
                {isValidating ? t("dicom_validating") : t("dicom_validate")}
              </Button>
            )}
            {!isUploadDone && (
              <Button
                onClick={handleSave}
                disabled={isBusy || !files.some(isUploadable)}
                size="sm"
                className="flex-1 min-w-[100px] sm:flex-none"
              >
                {isUploading ? t("dicom_uploading") : baseTranslate("upload")}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
