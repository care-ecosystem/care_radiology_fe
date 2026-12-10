import { DicomStudy, DiagnosticReportStatus } from "@/types/dicom";
import { FC, useEffect, useMemo, useRef, useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Archive,
  EllipsisVertical,
  Eye,
  FileText,
  Info,
} from "lucide-react";
import { format } from "date-fns";
import { PLUGIN_SLUG } from "@/constants";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Tooltip } from "@/components/ui/tooltip";
import { apis } from "@/apis";
import { cn, toast } from "@/lib/utils";
import { formatName } from "@/utils/auditUtils";
import { useNavigate } from "@tanstack/react-router";
import { useDiagnosticReport } from "@/hooks/useDiagnosticReport";

const formatUserName = (user?: DicomStudy["created_by"]) => {
  const name = formatName(user);
  return name === "-" ? "—" : name;
};

const TABLE_HEAD_CLASS =
  "h-10 min-h-10 bg-soft-background py-1 text-foreground";
const TABLE_ROW_CLASS = "border-border transition-none";

const ROW_BUTTON_SIZE_CLASS = "h-9 gap-1.5 px-3 text-sm";

const ROW_ICON_BUTTON_CLASS =
  "size-9 rounded-[min(var(--radius-md),10px)] text-foreground hover:bg-muted-background hover:text-foreground focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-expanded:bg-muted aria-expanded:text-foreground";


  const FIXED_TABLE_CLASS = "table-fixed min-w-[59rem]";
const COLUMN_WIDTH = {
  accession: "w-[16%]",
  date: "w-[16%]",
  modality: "w-[16%]",

  actions: "w-[22rem]",
} as const;


const ROW_MENU_CONTENT_CLASS =
  "min-w-40 border-0 bg-background text-foreground ring-1 ring-foreground/10";
const ROW_MENU_ITEM_CLASS =
  "min-h-11 px-2.5 focus:bg-muted focus:text-foreground md:min-h-10 md:px-2";

const formatSeriesValue = (value?: string | string[] | null) =>
  (Array.isArray(value) ? value.join(", ") : value) || "—";

type ViewReportButtonProps = {
  patientId: string;
  diagnosticReportId: string;
  status?: DiagnosticReportStatus | null;
  onClick: (diagnosticReportId: string) => void;
};

const ViewReportButton: FC<ViewReportButtonProps> = ({
  patientId,
  diagnosticReportId,
  status,
  onClick,
}) => {
  const { t } = useTranslation(PLUGIN_SLUG);
  const isFinal = status === DiagnosticReportStatus.final;
  const { data: report, isError } = useDiagnosticReport(
    patientId,
    isFinal ? undefined : diagnosticReportId,
  );

  useEffect(() => {
    if (isError) {
      toast.error(t("dicom_view_report_load_failed"), {
        id: "dicom-view-report-load-failed",
      });
    }
  }, [isError, t]);

  if (!isFinal && !report?.observations?.length) return null;

  return (
    <Button
      variant="outline"
      size="sm"
      className={ROW_BUTTON_SIZE_CLASS}
      onClick={() => onClick(diagnosticReportId)}
    >
      <FileText />
      {t("dicom_view_report")}
    </Button>
  );
};

type RadiologyStudyTableProps = {
  className?: string;
  studies?: DicomStudy[];
  canArchive?: boolean;
  onArchived?: () => void;
  patientId?: string;
  hideViewReport?: boolean;
  hideActions?: boolean;
  bordered?: boolean;
};

export const RadiologyStudyTable: FC<RadiologyStudyTableProps> = ({
  className,
  studies,
  canArchive = false,
  onArchived,
  patientId,
  hideViewReport = false,
  hideActions = false,
  bordered = true,
}) => {
  const { t } = useTranslation(PLUGIN_SLUG);
  const navigate = useNavigate();
  const showViewReport = !hideActions && !hideViewReport;
  const fixedLayout = !hideActions;
  const cellText = fixedLayout ? "truncate" : undefined;

  const [selectedStudy, setSelectedStudy] = useState<DicomStudy | null>(null);
  const [studyToArchive, setStudyToArchive] = useState<DicomStudy | null>(null);
  const [archiveReason, setArchiveReason] = useState("");
  const [isArchiving, setIsArchiving] = useState(false);
  const rowMenuUsedPointer = useRef(false);
  const selectedModalities =
    (selectedStudy?.study_modalities as string[] | undefined)?.join(", ") ||
    "—";

  const facilityId = useMemo(() => {
    const facilityMatch = window.location.pathname.match(/\/facility\/([^/]+)/);
    return facilityMatch?.[1] ?? ":facilityId";
  }, []);

  const handleViewStudy = (study: DicomStudy) => {
    window.open(
      `/facility/${facilityId}/patient/${patientId}/encounter/${study.encounter_id}/radiology/view/${study.study_uid}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const handleViewReport = (diagnosticReportId: string) => {
    navigate({
      to: `/facility/${facilityId}/patient/${patientId}/diagnostic_reports/${diagnosticReportId}`,
    });
  };

  const renderArchiveDetails = (study: DicomStudy) => (
    <div className="rounded-lg border border-red-200 bg-red-50 overflow-hidden">
      <div className="flex items-center gap-1.5 border-b border-red-200 bg-red-100 px-3 py-2 text-sm font-semibold text-red-900">
        <Archive size={12} />
        {t("radiology_archived")}
      </div>
      <dl className="flex flex-col gap-3 p-3 text-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-x-8">
          <div className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-sm font-semibold text-red-900">
              {t("radiology_archived_on")}
            </dt>
            <dd className="break-words text-gray-900">
              {(study.archived_datetime
                ? format(study.archived_datetime, "dd MMM yyyy, hh:mm a")
                : null) || "—"}
            </dd>
          </div>
          <div className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-sm font-semibold text-red-900">
              {t("radiology_archived_by")}
            </dt>
            <dd className="break-words text-gray-900">
              {formatUserName(study.archived_by)}
            </dd>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-0.5">
          <dt className="text-sm font-semibold text-red-900">
            {t("radiology_archive_reason")}
          </dt>
          <dd className="break-words text-gray-900">
            {study.archive_reason || "—"}
          </dd>
        </div>
      </dl>
    </div>
  );

  const renderArchiveTooltip = (study: DicomStudy) => (
    <div className="space-y-1.5 text-left whitespace-normal">
      <div>
        <p className="text-xs opacity-70">{t("radiology_archived_reason")}</p>
        <p className="break-words">{study.archive_reason || "—"}</p>
      </div>
      {(study.archived_by || study.archived_datetime) && (
        <p className="text-xs opacity-70">
          {[
            study.archived_by &&
              t("radiology_archived_by_name", {
                name: formatUserName(study.archived_by),
              }),
            study.archived_datetime &&
              format(study.archived_datetime, "dd MMM yyyy, hh:mm a"),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
    </div>
  );

  const closeArchiveDialog = () => {
    setStudyToArchive(null);
    setArchiveReason("");
  };

  const handleArchive = async () => {
    if (!studyToArchive || !patientId) return;

    const reason = archiveReason.trim();
    if (!reason) {
      toast.warning(t("radiology_please_enter_archive_reason"));
      return;
    }

    setIsArchiving(true);
    try {
      await apis.imagingStudy.archive(patientId, studyToArchive.id, {
        archive_reason: reason,
      });
      toast.success(t("radiology_study_archived_successfully"));
      closeArchiveDialog();
      onArchived?.();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("radiology_failed_to_archive_study"),
      );
    } finally {
      setIsArchiving(false);
    }
  };

  return (
    <>
      <div
        className={cn(
          "min-w-0 overflow-hidden",
          bordered && "rounded-md border border-border",
          className,
        )}
      >
        <Table className={cn(fixedLayout && FIXED_TABLE_CLASS)}>
          <TableHeader>
            <TableRow className={cn(TABLE_ROW_CLASS, "hover:bg-transparent")}>
              <TableHead className={cn(TABLE_HEAD_CLASS, "pl-4")}>
                {t("radiology_study_name")}
              </TableHead>
              <TableHead
                className={cn(
                  TABLE_HEAD_CLASS,
                  "px-4",
                  fixedLayout && COLUMN_WIDTH.accession,
                )}
              >
                {t("radiology_accession_number")}
              </TableHead>
              <TableHead
                className={cn(
                  TABLE_HEAD_CLASS,
                  "px-4",
                  fixedLayout && COLUMN_WIDTH.modality,
                )}
              >
                {t("radiology_study_modality")}
              </TableHead>
              <TableHead
                className={cn(
                  TABLE_HEAD_CLASS,
                  "px-4",
                  fixedLayout && COLUMN_WIDTH.date,
                )}
              >
                {t("radiology_study_date")}
              </TableHead>
              {!hideActions && (
                <TableHead
                  className={cn(
                    TABLE_HEAD_CLASS,
                    "pr-4 text-right",
                    COLUMN_WIDTH.actions,
                  )}
                >
                  <span className="sr-only">{t("radiology_actions")}</span>
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {studies?.map((study: DicomStudy) => {
              const studyName = study.study_description || "—";
              return (
                <TableRow
                  key={study.id}
                  className={cn(
                    TABLE_ROW_CLASS,
                    "hover:bg-muted/40",
                    study.is_archived && "bg-muted/30",
                  )}
                >
                  <TableCell className="py-3 pl-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={cn(
                          "truncate font-medium",
                          study.is_archived
                            ? "text-muted-foreground"
                            : "text-foreground",
                        )}
                        title={studyName}
                      >
                        {studyName}
                      </span>
                      {study.is_archived && (
                        <Tooltip
                          className="max-w-xs"
                          content={renderArchiveTooltip(study)}
                        >
                          <button
                            type="button"
                            className="inline-flex shrink-0 cursor-help items-center gap-1 rounded-sm border border-strong-border bg-muted-background px-2 py-px text-xs leading-4 font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                          >
                            {t("radiology_archived")}
                            <Info className="size-3" />
                          </button>
                        </Tooltip>
                      )}
                    </div>
                  </TableCell>
                  <TableCell
                    className={cn("px-4 text-muted-foreground", cellText)}
                    title={study.accession_number || undefined}
                  >
                    {study.accession_number || "—"}
                  </TableCell>
                  <TableCell className="px-4 text-muted-foreground">
                    <div className={cellText}>
                      {(study.study_modalities as string[])?.join(", ") || "—"}
                    </div>
                    {study.service_request?.title && (
                      <div
                        className={cn("text-xs", cellText)}
                        title={study.service_request.title}
                      >
                        {study.service_request.title}
                      </div>
                    )}
                  </TableCell>
                  <TableCell
                    className={cn("px-4 text-muted-foreground", cellText)}
                  >
                    {study.study_date ? (
                      <Tooltip
                        content={format(
                          study.study_date,
                          "dd MMM yyyy, hh:mm a",
                        )}
                      >
                        <span>{format(study.study_date, "dd MMMM, yyyy")}</span>
                      </Tooltip>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  {!hideActions && (
                    <TableCell className="pr-4 text-right">
                      {/* Archived rows keep only the menu, with Info in it. */}
                      <div className="flex items-center justify-end gap-1.5">
                        {showViewReport &&
                          !study.is_archived &&
                          patientId &&
                          study.service_request?.diagnostic_report_id && (
                            <ViewReportButton
                              patientId={patientId}
                              diagnosticReportId={
                                study.service_request.diagnostic_report_id
                              }
                              status={
                                study.service_request.diagnostic_report_status
                              }
                              onClick={handleViewReport}
                            />
                          )}
                        {!study.is_archived &&
                          patientId &&
                          study.encounter_id && (
                          <Button
                            variant="outline"
                            size="sm"
                            className={ROW_BUTTON_SIZE_CLASS}
                            onClick={() => handleViewStudy(study)}
                          >
                            <Eye />
                            {t("dicom_view_study")}
                          </Button>
                        )}
                        <DropdownMenu modal={false}>
                          <DropdownMenuTrigger
                            asChild
                            onPointerDown={() => {
                              rowMenuUsedPointer.current = true;
                            }}
                            onKeyDown={() => {
                              rowMenuUsedPointer.current = false;
                            }}
                          >
                            <Button
                              variant="ghost"
                              size="icon"
                              className={ROW_ICON_BUTTON_CLASS}
                              aria-label={t("radiology_more_options")}
                            >
                              <EllipsisVertical />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="end"
                            animation="host"
                            className={ROW_MENU_CONTENT_CLASS}
                            onKeyDown={() => {
                              rowMenuUsedPointer.current = false;
                            }}
                            onCloseAutoFocus={(e) => {
                              if (rowMenuUsedPointer.current) {
                                e.preventDefault();
                              }
                            }}
                          >
                            <DropdownMenuItem
                              className={ROW_MENU_ITEM_CLASS}
                              onSelect={() => setSelectedStudy(study)}
                            >
                              <Info />
                              {t("radiology_info")}
                            </DropdownMenuItem>
                            {canArchive &&
                              patientId &&
                              !study.is_archived &&
                              study.service_request
                                ?.diagnostic_report_status !==
                                DiagnosticReportStatus.final && (
                                <>
                                  <DropdownMenuSeparator className="bg-border" />
                                  <DropdownMenuItem
                                    className={cn(
                                      ROW_MENU_ITEM_CLASS,
                                      "text-red-600 focus:bg-red-600/10 focus:text-red-600 [&_svg]:text-red-600",
                                    )}
                                    onSelect={() => setStudyToArchive(study)}
                                  >
                                    <Archive />
                                    {t("radiology_archive")}
                                  </DropdownMenuItem>
                                </>
                              )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <Dialog
        open={!!selectedStudy}
        onOpenChange={(open) => !open && setSelectedStudy(null)}
      >
        <DialogContent
          className="max-w-[calc(100%-2rem)] sm:max-w-lg"
          aria-describedby={undefined}
        >
          <DialogHeader>
            <DialogTitle>{selectedStudy?.study_description || "—"}</DialogTitle>
          </DialogHeader>
          {selectedStudy && (
            <>

              <div className="grid grid-cols-2 gap-x-8 gap-y-6 mb-4">
                <div className="flex flex-col items-start gap-1">
                  <span className="text-sm font-semibold text-gray-700">
                    {t("radiology_study_date")}
                  </span>
                  <span className="text-sm text-gray-700">
                    {(selectedStudy.study_date
                      ? format(selectedStudy.study_date, "dd MMMM, yyyy")
                      : null) || "—"}
                  </span>
                </div>
                <div className="flex flex-col items-start gap-1">
                  <span className="text-sm font-semibold text-gray-700">
                    {t("radiology_study_modality")}
                  </span>
                  <span className="text-sm text-gray-700">
                    {selectedModalities}
                  </span>
                </div>
                <div className="flex flex-col items-start gap-1">
                  <span className="text-sm font-semibold text-gray-700">
                    {t("radiology_created_by")}
                  </span>
                  <span className="text-sm text-gray-700">
                    {formatUserName(selectedStudy.created_by)}
                  </span>
                </div>
                <div className="flex flex-col items-start gap-1">
                  <span className="text-sm font-semibold text-gray-700">
                    {t("radiology_updated_by")}
                  </span>
                  <span className="text-sm text-gray-700">
                    {formatUserName(selectedStudy.updated_by)}
                  </span>
                </div>
              </div>

              <div
                className={`border rounded-lg bg-gray-50 overflow-hidden ${selectedStudy.is_archived ? "mb-4" : ""}`}
              >
                <div className="flex justify-between gap-4 border-b bg-gray-100 px-3 py-2 text-sm font-semibold text-gray-700">
                  <span>{t("radiology_series_description")}</span>
                  <span>{t("radiology_instance_count")}</span>
                </div>
                <div className="p-3">
                  {selectedStudy.study_series.length > 0 ? (
                    selectedStudy.study_series.map((series) => (
                      <div
                        key={series.series_uid}
                        className="flex justify-between gap-4 text-sm text-gray-800 py-1"
                      >
                        <span>
                          {formatSeriesValue(series.series_description)}
                        </span>
                        <span>
                          {formatSeriesValue(series.series_instance_count)}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-gray-500 text-sm">
                      {t("radiology_no_series_found")}
                    </p>
                  )}
                </div>
              </div>

              {selectedStudy.is_archived && renderArchiveDetails(selectedStudy)}
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!studyToArchive}
        onOpenChange={(open) => !open && closeArchiveDialog()}
      >
        <DialogContent className="max-w-[calc(100%-2rem)] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("radiology_archive_study")}</DialogTitle>
            <DialogDescription>
              {t("radiology_archive_study_description", {
                study:
                  studyToArchive?.study_description ||
                  studyToArchive?.study_uid,
              })}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-2">
            <Label htmlFor="archive-reason">
              {t("radiology_archive_reason")}
            </Label>
            <textarea
              id="archive-reason"
              rows={3}
              value={archiveReason}
              onChange={(e) => setArchiveReason(e.target.value)}
              placeholder={t("radiology_enter_archive_reason")}
              className="w-full rounded-md border border-gray-200 bg-white px-3 py-2 text-sm shadow-xs placeholder:text-gray-500 focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-gray-950 disabled:opacity-50"
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={closeArchiveDialog}
              disabled={isArchiving}
            >
              {t("radiology_cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={handleArchive}
              loading={isArchiving}
              disabled={!archiveReason.trim()}
            >
              {t("radiology_archive")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default RadiologyStudyTable;
