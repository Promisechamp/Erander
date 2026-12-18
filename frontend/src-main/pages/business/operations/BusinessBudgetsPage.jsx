import { Wallet } from "lucide-react";
import BusinessPage from "../components/BusinessPage";
import { Notice, Skeleton } from "@/components/ui";
import * as api from "@/services/business/businessWorkspaceApi";
import useBusinessPermissions from "../components/useBusinessPermissions";
import { BudgetsTab, BusinessHero, HeroStat } from "./OperationsSections";
import useOperationsData from "./useOperationsData";

export default function BusinessBudgetsPage() {
  const { can } = useBusinessPermissions();
  const allowed = can("manage_budgets");
  const data = useOperationsData({ budgets: allowed });

  return (
    <BusinessPage size="full">
      <BusinessHero
        eyebrow="Spending control"
        title="Budgets & limits"
        description="Set business budgets and per-member spending limits that apply before any errand is funded."
        meta={!data.loading && allowed ? <HeroStat icon={Wallet} value={data.budgets.filter((b) => b.is_active).length} label="active budgets" /> : null}
      />
      {!allowed ? <Notice tone="warning">You do not have permission to manage budgets in this business. Contact a business administrator if you need access.</Notice> : null}
      {data.error ? <Notice tone="warning" onDismiss={() => data.setError("")}>{data.error}</Notice> : null}
      {allowed ? (data.loading ? (
        <div className="grid gap-3 lg:grid-cols-2"><Skeleton className="h-44" /><Skeleton className="h-44" /></div>
      ) : (
        <BudgetsTab
          budgets={data.budgets}
          limits={data.limits}
          activeMembers={data.activeMembers}
          busy={data.busy}
          onCreateBudget={(payload) => data.act(() => api.createBusinessBudget(payload), "Budget created.")}
          onToggleBudget={(row) => data.act(() => api.setBusinessBudgetStatus(row.id, !row.is_active), `Budget ${row.is_active ? "deactivated" : "activated"}.`)}
          onSaveLimit={(payload) => data.act(() => api.setBusinessMemberSpendingLimit(payload), "Member spending limits saved.")}
        />
      )) : null}
    </BusinessPage>
  );
}
