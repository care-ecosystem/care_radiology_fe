import { FC, useEffect, useState } from "react";
import { EncounterTabProps } from "@/types/encounterTab";
import { EncounterStatus } from "@/types/encounter";
import { useTranslation } from "react-i18next";
import { Plus, ScanLine, SearchIcon, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { FilterSelect } from "@/components/ui/filter-select";
import {
  Frame,
  FrameFooter,
  FrameHeader,
  FramePanel,
} from "@/components/ui/frame";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Skeleton } from "@/components/ui/skeleton";
import Pagination from "@/components/ui/pagination";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "@/lib/utils";
import RadiologyStudyTable from "./RadiologyStudyTable";
import { DicomStudy } from "@/types/dicom";
import { ArchiveState } from "@/types/imagingStudy";
import { PLUGIN_SLUG } from "@/constants";
import { useRadiologyPermissions } from "@/hooks/useRadiologyPermissions";
import {
  encounterImagingStudiesQueryKey,
  imagingStudyQueryKey,
  toDicomStudies,
  useEncounterImagingStudies,
} from "@/hooks/useRadiologyStudies";
import { useUrlQueryParams } from "@/hooks/useUrlQueryParams";
import EncounterDicomUploadDialog from "./EncounterDicomUploadDialog";

const RADIOLOGY_TAB_KEY = "radiology";
const IMAGING_STUDIES_PAGE_SIZE = 14;
const notifiedToasts = new Set<string>();

const DICOM_UPLOAD_ALLOWED_ENCOUNTER_STATUSES = new Set<EncounterStatus>([
  EncounterStatus.planned,
  EncounterStatus.in_progress,
]);

const isRadiologyTabOpen = () =>
  window.location.pathname.split("/").filter(Boolean).pop() ===
  RADIOLOGY_TAB_KEY;

const toastOncePerVisit = (key: string, message: string) => {
  if (!isRadiologyTabOpen() || notifiedToasts.has(key)) return;
  notifiedToasts.add(key);
  toast.error(message);
};

export const RadiologyEncounterTab: FC<EncounterTabProps> = ({
  encounter,
  patient,
}) => {
  const { t } = useTranslation(PLUGIN_SLUG);
  const queryClient = useQueryClient();

  const [query, updateQuery] = useUrlQueryParams();
  const pageParam = Number(query.get("page"));
  const page =
    Number.isSafeInteger(pageParam) && pageParam >= 1 ? pageParam - 1 : 0;
  const isArchivedParam = query.get("is_archived");

  const archivedFilter: ArchiveState | undefined =
    isArchivedParam === "true"
      ? "archived"
      : isArchivedParam === "false"
        ? "active"
        : undefined;

  const nameParam = query.get("name") ?? "";
  const [searchInput, setSearchInput] = useState(nameParam);
  const [syncedNameParam, setSyncedNameParam] = useState(nameParam);
  if (nameParam !== syncedNameParam) {
    setSyncedNameParam(nameParam);
    if (nameParam !== searchInput.trim()) setSearchInput(nameParam);
  }
  const commitSearch = () =>
    updateQuery({ name: searchInput.trim() || undefined });
  const setPage = (nextPage: number) =>
    updateQuery({ page: String(nextPage + 1) });
  const [showUploader, setShowUploader] = useState(false);
  const facilityId = encounter.facility?.id;
  const {
    canReadRadiology,
    canWriteRadiology,
    isLoading: isPermissionLoading,
    error: permissionError,
  } = useRadiologyPermissions(facilityId);
  const encounterStudiesQueryKey = encounterImagingStudiesQueryKey(
    patient.id,
    encounter.id,
  );
  const {
    data: imagingStudies,
    isLoading,
    isError,
  } = useEncounterImagingStudies(patient.id, encounter.id, {
    enabled: canReadRadiology,
    limit: IMAGING_STUDIES_PAGE_SIZE,
    offset: page * IMAGING_STUDIES_PAGE_SIZE,
    archiveState: archivedFilter,
  });
  const totalImagingStudies = imagingStudies?.count ?? 0;
  const dicomStudies = imagingStudies?.results.flatMap(toDicomStudies);

  const handleUploadSuccess = () => {
    queryClient.invalidateQueries({ queryKey: encounterStudiesQueryKey });
    queryClient.invalidateQueries({
      queryKey: imagingStudyQueryKey(patient.id).slice(0, 2),
    });
  };

  useEffect(
    () => () => {
      if (!isRadiologyTabOpen()) notifiedToasts.clear();
    },
    [],
  );

  const hasRadiologyAccess = canReadRadiology || canWriteRadiology;
  const isUploadAllowedForEncounterStatus =
    !!encounter.status &&
    DICOM_UPLOAD_ALLOWED_ENCOUNTER_STATUSES.has(encounter.status);
  const canUploadDicom =
    canWriteRadiology && !!facilityId && isUploadAllowedForEncounterStatus;
  const canArchive =
    canWriteRadiology && encounter.status !== EncounterStatus.completed;

  useEffect(() => {
    if (permissionError && !hasRadiologyAccess) {
      toastOncePerVisit(
        "permission_check_failed",
        permissionError.message || t("radiology_permission_check_failed"),
      );
    }
  }, [permissionError, hasRadiologyAccess, t]);

  useEffect(() => {
    if (isError) {
      toastOncePerVisit("load_failed", t("radiology_failed_to_load_studies"));
    }
  }, [isError, t]);

  const searchTerm = searchInput.trim().toLowerCase();
  const filteredStudies = dicomStudies?.filter((s: DicomStudy) => {
    if (!searchTerm) return true;
    return [s.study_description, s.accession_number].some((value) =>
      value?.toLowerCase().includes(searchTerm),
    );
  });

  const isFiltered = !!searchTerm || archivedFilter !== undefined;
  const hasVisibleStudies = !isLoading && !!filteredStudies?.length;
  const hasMultiplePages = totalImagingStudies > IMAGING_STUDIES_PAGE_SIZE;
  const setArchiveFilter = (state?: ArchiveState) =>
    updateQuery({
      is_archived:
        state === "archived" ? "true" : state === "active" ? "false" : undefined,
      page: undefined,
    });

  if (isPermissionLoading) {
    return (
      <div
        role="status"
        aria-label={t("radiology_please_wait")}
        className="py-4"
      >
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!hasRadiologyAccess) {
    return (
      <EmptyState
        className="h-full min-h-96"
        icon={<ShieldAlert className="size-8 text-placeholder-foreground" />}
        title={t("radiology_no_permission")}
        description={t("radiology_no_permission_description")}
      />
    );
  }

  return (
    <div className="py-4">
      {canUploadDicom && (
        <EncounterDicomUploadDialog
          open={showUploader}
          onClose={() => setShowUploader(false)}
          patientId={patient.id}
          encounterId={encounter.id}
          onUploadSuccess={handleUploadSuccess}
        />
      )}

      {!canReadRadiology ? (
        <>
          {canUploadDicom && (
            <div className="mb-4 flex justify-end">
              <Button variant="outline" onClick={() => setShowUploader(true)}>
                <Plus />
                {t("dicom_upload_data")}
              </Button>
            </div>
          )}
          <EmptyState
            className="min-h-64"
            icon={
              <ShieldAlert className="size-8 text-placeholder-foreground" />
            }
            title={t("radiology_no_permission")}
            description={t(
              canUploadDicom
                ? "radiology_upload_only_description"
                : !isUploadAllowedForEncounterStatus
                  ? "radiology_upload_not_allowed_for_encounter_status"
                  : "radiology_no_permission_description",
            )}
          />
        </>
      ) : (
        <Frame spacing="sm" className="min-w-0">
          <FrameHeader className="flex-row flex-wrap items-center gap-2">
            <InputGroup className="bg-background sm:w-auto sm:max-w-xs sm:flex-1">
              <InputGroupInput
                id="search-radiology-studies"
                aria-label={t("dicom_search_by_study_name_or_accession_number")}
                placeholder={t(
                  "dicom_search_by_study_name_or_accession_number",
                )}
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onBlur={commitSearch}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitSearch();
                }}
              />
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
            </InputGroup>
            <FilterSelect
              value={archivedFilter ?? ""}
              label={t("radiology_status")}
              allLabel={t("radiology_all")}
              options={[
                { value: "active", label: t("radiology_active") },
                { value: "archived", label: t("radiology_archived") },
              ]}
              onValueChange={(state) => setArchiveFilter(state as ArchiveState)}
              onClear={() => setArchiveFilter(undefined)}
            />
            {canUploadDicom && (
              <div className="ml-auto">
                <Button variant="outline" onClick={() => setShowUploader(true)}>
                  <Plus />
                  {t("dicom_upload_data")}
                </Button>
              </div>
            )}
          </FrameHeader>

          <FramePanel className="min-w-0 overflow-hidden p-0 **:data-[slot=table-container]:rounded-none **:data-[slot=table-container]:border-0">
            {isLoading ? (
              <div className="space-y-2 p-3" role="status">
                {Array.from({ length: 5 }, (_, index) => (
                  <Skeleton key={index} className="h-12 w-full" />
                ))}
              </div>
            ) : !filteredStudies?.length ? (
              <Empty className="p-6 sm:p-10">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <ScanLine />
                  </EmptyMedia>
                  <EmptyTitle>{t("dicom_no_studies_found")}</EmptyTitle>
                  <EmptyDescription>
                    {t(
                      isFiltered
                        ? "radiology_try_adjusting_filters_or_search"
                        : "radiology_no_studies_description",
                    )}
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <RadiologyStudyTable
                studies={filteredStudies}
                canArchive={canArchive}
                onArchived={handleUploadSuccess}
                patientId={patient.id}
                bordered={false}
              />
            )}
          </FramePanel>

          {(hasVisibleStudies || hasMultiplePages) && (
            <FrameFooter className="flex-row flex-wrap items-center justify-between gap-3">
              {hasVisibleStudies && (
                <p className="text-xs text-muted-foreground">
                  {t("radiology_studies_result_range", {
                    start: page * IMAGING_STUDIES_PAGE_SIZE + 1,
                    end: Math.min(
                      (page + 1) * IMAGING_STUDIES_PAGE_SIZE,
                      totalImagingStudies,
                    ),
                    total: totalImagingStudies,
                  })}
                </p>
              )}
              {hasMultiplePages && (
                <Pagination
                  data={{ totalCount: totalImagingStudies }}
                  onChange={(nextPage) => setPage(nextPage - 1)}
                  defaultPerPage={IMAGING_STUDIES_PAGE_SIZE}
                  cPage={page + 1}
                  className=""
                />
              )}
            </FrameFooter>
          )}
        </Frame>
      )}
    </div>
  );
};

export default RadiologyEncounterTab;
