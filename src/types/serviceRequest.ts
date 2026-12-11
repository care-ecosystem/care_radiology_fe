import { Encounter } from "./encounter";
import { DiagnosticReportStatus } from "./dicom";
import { User } from "./user";

export interface Coding {
  code: string;
  display: string;
  system: string;
}

export interface DiagnosticReportReference {
  id: string;
  status?: DiagnosticReportStatus;
  [key: string]: unknown;
}

export interface ActivityDefinitionReference {
  id: string;
  [key: string]: unknown;
}

export interface ServiceRequest {
  id: string;
  title?: string;
  encounter: Encounter;
  requester: User;
  code?: Coding;
  body_site?: Coding;
  category?: string;
  status?: string;
  activity_definition?: ActivityDefinitionReference | null;
  diagnostic_reports?: DiagnosticReportReference[];

  [key: string]: unknown;
}
