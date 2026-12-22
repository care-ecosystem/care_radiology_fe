import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";

import { PLUGIN_SLUG } from "@/constants";
import { ComboBox } from "@/components/ui/combobox";
import {
  AeTitleField,
  DeviceConfigureFormProps,
  DeviceStatusWarning,
  dicomEnablerLabel,
  FormSection,
  Ipv4Field,
  SelectField,
  useDicomEnabler,
  useDeviceStatusIssues,
  useDicomEnablers,
  useDropAssignmentStatus,
  withoutAssignmentStatus,
} from "@/components/modality/common";
import {
  CareDevice,
  DEFAULT_STUDY_UID_ROOT,
  DicomDeviceMetadata,
  MachineEndpoint,
  MODALITY_CODES,
  ModalityCode,
} from "@/types/modalityDevice";

const MODALITY_CODE_OPTIONS = MODALITY_CODES.map(({ code, display }) => ({
  value: code,
  label: `${code} - ${display}`,
}));

// care_metadata form of a DICOM device (care_type "dicom")
export default function DicomDeviceConfigureForm({
  facilityId,
  metadata,
  onChange,
}: DeviceConfigureFormProps) {
  const { t } = useTranslation(PLUGIN_SLUG);
  const meta = metadata as DicomDeviceMetadata;
  useDropAssignmentStatus(meta, onChange);
  const dicomEnablerId = useId();
  const modalityCodeId = useId();
  useEffect(() => {
    if (!meta.study_uid_root) {
      onChange(
        withoutAssignmentStatus({
          ...meta,
          study_uid_root: DEFAULT_STUDY_UID_ROOT,
        }),
      );
    }
  }, [meta.study_uid_root]);
  const [enablerSearch, setEnablerSearch] = useState("");
  const { data: enablers, isLoading: enablersLoading } = useDicomEnablers(
    facilityId,
    enablerSearch,
  );
  const { data: selectedEnabler } = useDicomEnabler(
    facilityId,
    meta.dicom_enabler,
  );

  const getStatusIssues = useDeviceStatusIssues();

  const toEnablerOption = (device: CareDevice) => {
    const issues = getStatusIssues(device);
    return {
      value: device.id,
      label: dicomEnablerLabel(device),
      description: issues.length ? issues.join(" · ") : undefined,
    };
  };
  const enablerOptions = (enablers?.results ?? []).map(toEnablerOption);
  // Keep the selected DICOM Enabler as an option so its name shows even when the search
  // results leave it out
  if (
    selectedEnabler &&
    !enablerOptions.some(({ value }) => value === selectedEnabler.id)
  ) {
    enablerOptions.unshift(toEnablerOption(selectedEnabler));
  }

  const linkedEnabler = meta.dicom_enabler
    ? selectedEnabler?.id === meta.dicom_enabler
      ? selectedEnabler
      : enablers?.results.find(({ id }) => id === meta.dicom_enabler)
    : undefined;
  const linkedEnablerIssues = linkedEnabler
    ? getStatusIssues(linkedEnabler)
    : [];
  const isInactive =
    !!linkedEnabler?.status && linkedEnabler.status !== "active";
  const isUnavailable =
    !!linkedEnabler?.availability_status &&
    linkedEnabler.availability_status !== "available";
  const linkedEnablerWarning =
    isInactive && isUnavailable
      ? t("radiology_modality_linking_inactive_unavailable_device")
      : isInactive
        ? t("radiology_modality_linking_inactive_device")
        : t("radiology_modality_linking_unavailable_device");

  const emitChange = (next: DicomDeviceMetadata) =>
    onChange(withoutAssignmentStatus(next));

  const handleMachineChange = <K extends keyof MachineEndpoint>(
    key: K,
    value: MachineEndpoint[K],
  ) => emitChange({ ...meta, machine: { ...meta.machine, [key]: value } });

  return (
    <div className="space-y-6">
      <FormSection title={t("radiology_modality_dicom_enabler")}>
        <SelectField
          label={t("radiology_modality_dicom_enabler")}
          required
          isEmpty={!meta.dicom_enabler}
          htmlFor={dicomEnablerId}
        >
          <ComboBox
            id={dicomEnablerId}
            options={enablerOptions}
            value={meta.dicom_enabler ?? null}
            onSelect={(value) => {
              emitChange({ ...meta, dicom_enabler: value });
              setEnablerSearch("");
            }}
            search={enablerSearch}
            onSearchChange={setEnablerSearch}
            loading={enablersLoading}
            placeholder={t("radiology_modality_select_dicom_enabler")}
            searchPlaceholder={t("radiology_modality_search_dicom_enabler")}
            emptyMessage={t("radiology_modality_no_dicom_enablers_found")}
            loadingMessage={t("radiology_loading")}
          />
          {linkedEnablerIssues.length > 0 && (
            <DeviceStatusWarning
              issues={linkedEnablerIssues}
              message={linkedEnablerWarning}
            />
          )}
        </SelectField>
      </FormSection>
      <FormSection title={t("radiology_modality_machine")}>
        <AeTitleField
          label={t("radiology_modality_ae_title")}
          required
          placeholder={t("radiology_modality_machine_ae_title_placeholder")}
          tooltip={t("radiology_modality_machine_ae_title_tooltip")}
          value={meta.machine?.ae_title ?? ""}
          onChange={(value) => handleMachineChange("ae_title", value)}
        />
        <SelectField
          label={t("radiology_modality_code")}
          required
          tooltip={t("radiology_modality_code_tooltip")}
          isEmpty={!meta.machine?.modality}
          htmlFor={modalityCodeId}
        >
          <ComboBox
            id={modalityCodeId}
            options={MODALITY_CODE_OPTIONS}
            value={meta.machine?.modality ?? null}
            onSelect={(value) =>
              handleMachineChange("modality", value as ModalityCode)
            }
            placeholder={t("radiology_modality_select_code")}
            searchPlaceholder={t("radiology_modality_search_code")}
            emptyMessage={t("radiology_modality_no_codes_found")}
          />
        </SelectField>
        <Ipv4Field
          label={t("radiology_modality_ip")}
          placeholder={t("radiology_modality_machine_ip_placeholder")}
          tooltip={t("radiology_modality_machine_ip_tooltip")}
          value={meta.machine?.ip ?? ""}
          onChange={(value) => handleMachineChange("ip", value)}
        />
      </FormSection>
    </div>
  );
}
