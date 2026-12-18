import AdminRecordsPage from "./shared/records/AdminRecordsPage";

export default function BusinessesPage() {
  return (
    <AdminRecordsPage
      section="businesses"
      title="Businesses"
      description="Browse registered business accounts, their operating currency, verification state and account owner."
      datasets={[{ value: "businesses", label: "All businesses" }]}
      initialDataset="businesses"
      statusOptions={["active", "suspended", "deactivated"]}
    />
  );
}
