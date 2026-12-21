import { DicomStudy, DiagnosticReportStatus } from "@/types/dicom";
import { FC, useEffect, useMemo, useState } from "react";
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
  TriangleAlert,
} from "lucide-react";
import { format } from "date-fns";
import { PLUGIN_SLUG } from "@/constants";
import { Trans, useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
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
import { Textarea } from "@/components/ui/textarea";
import { TooltipComponent } from "@/components/ui/tooltip";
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


  const FIXED_TABLE_CLASS = "table-fixed min-w-[64rem]";
const COLUMN_WIDTH = {
  accession: "w-48",
  date: "w-36",
  modality: "w-[18%]",
  actions: "w-[20.5rem]",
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
  compact?: boolean;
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
  compact = false,
}) => {
  const { t } = useTranslation(PLUGIN_SLUG);
  const navigate = useNavigate();
  const showViewReport = !hideActions && !hideViewReport;
  const fixedLayout = !hideActions && !compact;
  const cellText = fixedLayout ? "truncate" : undefined;
  // Without the fixed layout, keep short values on one line so they show in full.
  const noWrap = fixedLayout ? undefined : "whitespace-nowrap";

  const [selectedStudy, setSelectedStudy] = useState<DicomStudy | null>(null);
  const [studyToArchive, setStudyToArchive] = useState<DicomStudy | null>(null);
  const [archiveReason, setArchiveReason] = useState("");
  const [isArchiving, setIsArchiving] = useState(false);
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
    <div className="rounded-lg border border-destructive/30 bg-destructive/5 overflow-hidden">
      <div className="flex items-center gap-1.5 border-b border-destructive/30 bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive">
        <Archive size={12} />
        {t("radiology_archived")}
      </div>
      <dl className="flex flex-col gap-3 p-3 text-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-x-8">
          <div className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-sm font-semibold text-destructive">
              {t("radiology_archived_on")}
            </dt>
            <dd className="wrap-break-word text-foreground">
              {(study.archived_datetime
                ? format(study.archived_datetime, "dd MMM yyyy, hh:mm a")
                : null) || "—"}
            </dd>
          </div>
          <div className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-sm font-semibold text-destructive">
              {t("radiology_archived_by")}
            </dt>
            <dd className="wrap-break-word text-foreground">
              {formatUserName(study.archived_by)}
            </dd>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-0.5">
          <dt className="text-sm font-semibold text-destructive">
            {t("radiology_archive_reason")}
          </dt>
          <dd className="wrap-break-word text-foreground">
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
        <p className="wrap-break-word">{study.archive_reason || "—"}</p>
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
    if (!reason) return;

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
                <div className={cn(compact && "min-w-56")}>
                  {t("radiology_study_name")}
                </div>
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
                    fixedLayout ? COLUMN_WIDTH.actions : "w-px",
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
                  <TableCell
                    className={cn(
                      "py-3 pl-4",
                      compact && "w-full max-w-0",
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <TooltipComponent
                        content={studyName}
                        className="wrap-break-word"
                      >
                        <span
                          className={cn(
                            "truncate font-medium",
                            study.is_archived
                              ? "text-muted-foreground"
                              : "text-foreground",
                          )}
                        >
                          {studyName}
                        </span>
                      </TooltipComponent>
                      {study.is_archived && (
                        <TooltipComponent
                          content={renderArchiveTooltip(study)}
                          className="max-w-xs"
                        >
                          <button
                            type="button"
                            className="inline-flex shrink-0 cursor-help items-center gap-1 rounded-sm border border-strong-border bg-muted-background px-2 py-px text-xs leading-4 font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                          >
                            {t("radiology_archived")}
                            <Info className="size-3" />
                          </button>
                        </TooltipComponent>
                      )}
                    </div>
                  </TableCell>
                  <TableCell
                    className={cn("px-4 text-muted-foreground", cellText, noWrap)}
                  >
                    {study.accession_number ? (
                      <TooltipComponent
                        content={study.accession_number}
                        className="wrap-break-word"
                      >
                        <span>{study.accession_number}</span>
                      </TooltipComponent>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className="px-4 text-muted-foreground">
                    <div className={cellText}>
                      {(study.study_modalities as string[])?.join(", ") || "—"}
                    </div>
                    {study.service_request?.title && (
                      <TooltipComponent
                        content={study.service_request.title}
                        className="wrap-break-word"
                      >
                        <div className={cn("text-xs", cellText)}>
                          {study.service_request.title}
                        </div>
                      </TooltipComponent>
                    )}
                  </TableCell>
                  <TableCell
                    className={cn("px-4 text-muted-foreground", cellText, noWrap)}
                  >
                    {study.study_date ? (
                      <TooltipComponent
                        content={format(study.study_date, "dd MMM yyyy, hh:mm a")}
                      >
                        <span>{format(study.study_date, "dd MMM yyyy")}</span>
                      </TooltipComponent>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  {!hideActions && (
                    <TableCell className={cn("pr-4 text-right", noWrap)}>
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
                            render={
                              <Button
                                variant="ghost"
                                size="icon"
                                className={ROW_ICON_BUTTON_CLASS}
                                aria-label={t("radiology_more_options")}
                              />
                            }
                          >
                            <EllipsisVertical />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="end"
                            className={ROW_MENU_CONTENT_CLASS}
                            finalFocus={(closeType) => closeType === "keyboard"}
                          >
                            <DropdownMenuItem
                              className={ROW_MENU_ITEM_CLASS}
                              onClick={() => setSelectedStudy(study)}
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
                                    variant="destructive"
                                    className={ROW_MENU_ITEM_CLASS}
                                    onClick={() => setStudyToArchive(study)}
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
          className="max-w-[calc(100%-2rem)] grid-cols-1 sm:max-w-lg"
          aria-describedby={undefined}
        >
          <DialogHeader>
            <DialogTitle className="leading-snug wrap-anywhere">
              {selectedStudy?.study_description || "—"}
            </DialogTitle>
          </DialogHeader>
          {selectedStudy && (
            <>

              <div className="grid grid-cols-2 gap-x-8 gap-y-6 mb-4">
                <div className="flex min-w-0 flex-col items-start gap-1">
                  <span className="text-sm font-semibold text-muted-foreground">
                    {t("radiology_study_date")}
                  </span>
                  <span className="text-sm text-muted-foreground wrap-anywhere">
                    {(selectedStudy.study_date
                      ? format(selectedStudy.study_date, "dd MMM yyyy")
                      : null) || "—"}
                  </span>
                </div>
                <div className="flex min-w-0 flex-col items-start gap-1">
                  <span className="text-sm font-semibold text-muted-foreground">
                    {t("radiology_study_modality")}
                  </span>
                  <span className="text-sm text-muted-foreground wrap-anywhere">
                    {selectedModalities}
                  </span>
                </div>
                <div className="flex min-w-0 flex-col items-start gap-1">
                  <span className="text-sm font-semibold text-muted-foreground">
                    {t("radiology_created_by")}
                  </span>
                  <span className="text-sm text-muted-foreground wrap-anywhere">
                    {formatUserName(selectedStudy.created_by)}
                  </span>
                </div>
                <div className="flex min-w-0 flex-col items-start gap-1">
                  <span className="text-sm font-semibold text-muted-foreground">
                    {t("radiology_updated_by")}
                  </span>
                  <span className="text-sm text-muted-foreground wrap-anywhere">
                    {formatUserName(selectedStudy.updated_by)}
                  </span>
                </div>
              </div>

              <div
                className={`border border-border rounded-lg bg-soft-background overflow-hidden ${selectedStudy.is_archived ? "mb-4" : ""}`}
              >
                <div className="flex justify-between gap-4 border-b border-border bg-muted px-3 py-2 text-sm font-semibold text-muted-foreground">
                  <span>{t("radiology_series_description")}</span>
                  <span>{t("radiology_instance_count")}</span>
                </div>
                <div className="p-3">
                  {selectedStudy.study_series.length > 0 ? (
                    selectedStudy.study_series.map((series) => (
                      <div
                        key={series.series_uid}
                        className="flex justify-between gap-4 text-sm text-foreground py-1"
                      >
                        <span className="min-w-0 wrap-anywhere">
                          {formatSeriesValue(series.series_description)}
                        </span>
                        <span className="shrink-0">
                          {formatSeriesValue(series.series_instance_count)}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-soft-foreground text-sm">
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
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              <div className="flex flex-row">
                <div className="my-1 mr-3 rounded-full bg-destructive/10 px-5 py-4 text-center">
                  <TriangleAlert
                    aria-hidden="true"
                    className="size-4.5 text-destructive"
                  />
                </div>
                <div className="text-sm">
                  <span className="block text-xl text-foreground">
                    {t("radiology_archive_study")}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {t("radiology_archive_irreversible")}
                  </span>
                </div>
              </div>
            </DialogTitle>
          </DialogHeader>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              handleArchive();
            }}
            className="mx-2 my-4 flex w-full flex-col"
          >
            <div>
              <Label htmlFor="archive-reason" className="mb-2 text-foreground">
                <span>
                  <Trans
                    t={t}
                    i18nKey="radiology_state_reason_for_archiving"
                    values={{
                      name:
                        studyToArchive?.study_description ||
                        studyToArchive?.study_uid,
                    }}
                    components={{ strong: <strong /> }}
                  />
                </span>
              </Label>
              <Textarea
                id="archive-reason"
                rows={6}
                className="max-h-[40vh] overflow-y-auto wrap-anywhere"
                required
                placeholder={t("radiology_type_the_reason")}
                value={archiveReason}
                onChange={(e) => setArchiveReason(e.target.value)}
              />
            </div>
            <div className="mt-4 flex flex-col-reverse justify-end gap-2 md:flex-row">
              <Button
                type="button"
                variant="outline"
                onClick={closeArchiveDialog}
                disabled={isArchiving}
              >
                {t("radiology_cancel")}
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={isArchiving || !archiveReason.trim()}
              >
                {t("radiology_proceed")}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default RadiologyStudyTable;
