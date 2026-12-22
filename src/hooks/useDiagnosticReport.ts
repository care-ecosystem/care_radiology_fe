import { useQuery } from "@tanstack/react-query";
import { apis } from "@/apis";
import { DiagnosticReport } from "@/types/diagnosticReports";

export function useDiagnosticReport(
  patientId?: string,
  diagnosticReportId?: string,
) {
  return useQuery<DiagnosticReport>({
    queryKey: ["diagnosticReport", diagnosticReportId],
    queryFn: () =>
      apis.diagnosticReport.retrieve(patientId!, diagnosticReportId!),
    enabled: !!patientId && !!diagnosticReportId,
  });
}
