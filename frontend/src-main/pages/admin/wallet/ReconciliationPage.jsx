import AdminRecordsPage from "../shared/records/AdminRecordsPage";

export default function ReconciliationPage() {
  return <AdminRecordsPage section="reconciliation" title="Financial reconciliation" description="Run wallet, ledger and procurement-integrity checks. Review duplicate receipt evidence, unusual purchase patterns and execution-fund variances; findings require human review and never trigger automatic corrections." datasets={[{ value: "runs", label: "Reconciliation runs" }, { value: "issues", label: "Reconciliation issues" }]} initialDataset="issues" statusOptions={["open", "investigating", "resolved", "ignored", "pending", "running", "completed", "completed_with_issues", "failed"]} />;
}
