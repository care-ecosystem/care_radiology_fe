export interface DicomIdentifiers {
  studyUid: string;
  sopInstanceUid: string;
  accessionNumber: string | null;
}

export interface StudyValidateRequest {
  study_uid: string;
  accession_number: string | null;
  sop_instance_uids: string[];
}

export interface ImagingStudyValidateRequest {
  encounter_id: string;
  service_request_id?: string;
  studies: StudyValidateRequest[];
}

export interface ImagingStudyValidateResponse {
  valid: boolean;
  errors: { study_uid: string; type: string; msg: string }[];
  /** SOP Instance UIDs of the files that are already in the PACS. */
  duplicates: string[];
}

export interface ImagingStudyUploadRequest {
  encounter_id: string;
  service_request_id?: string;
  study_uid: string;
  files: { name: string; content: Blob }[];
}

export interface FileUploadError {
  type: string;
  msg: string;
  retryable: boolean;
  /** The file is in the PACS, but could not be linked. */
  uploaded: boolean;
}

export interface FileUploadResult {
  /** Position of the file in the request's `files`. */
  index: number;
  sop_instance_uid: string | null;
  status: "stored" | "invalid";
  error: FileUploadError | null;
}

export interface ImagingStudyUploadResponse {
  study_uid: string;
  service_request_id: string | null;
  results: FileUploadResult[];
}
