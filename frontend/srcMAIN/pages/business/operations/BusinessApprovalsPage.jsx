import { useState } from "react";
import { Clock3 } from "lucide-react";
import BusinessPage from "../components/BusinessPage";
import { PromptDialog } from "@/components/ConfirmDialog";
import { Notice, Skeleton } from "@/components/ui";
import * as api from "@/services/business/businessWorkspaceApi";
import useBusinessPermissions from "../components/useBusinessPermissions";
import { ApprovalsTab, BusinessHero, HeroStat } from "./OperationsSections";
import useOperationsData from "./useOperationsData";

export default function BusinessApprovalsPage() {
  const { can } = useBusinessPermissions();
  const allowed = can("manage_approvals");
  const data = useOperationsData({ approvals: allowed });
  const [reviewing, setReviewing] = useState(null);

  async function submitReview(note) {
    if (!reviewing) return;
    const { id, decision } = reviewing;
    const ok = await data.act(() => api.reviewBusinessApprovalRequest(id, { decision, review_note: note || "" }), `Request ${decision}.`);
    if (ok) setReviewing(null);
  }

  return (
    <BusinessPage size="full">
      <BusinessHero
        eyebrow="Governance"
        title="Approvals"
        description="Review funding requests and set the policy that decides when approval is needed."
        meta={!data.loading && allowed ? <HeroStat icon={Clock3} value={data.pendingCount} label="pending" /> : null}
      />
      {!allowed ? <Notice tone="warning">You do not have permission to manage approvals in this business. Contact a business administrator if you need access.</Notice> : null}
      {data.error ? <Notice tone="warning" onDismiss={() => data.setError("")}>{data.error}</Notice> : null}
      {allowed ? (data.loading ? (
        <div className="grid gap-3 lg:grid-cols-2"><Skeleton className="h-44" /><Skeleton className="h-44" /></div>
      ) : (
        <ApprovalsTab
          requests={data.requests}
          policy={data.policy}
          setPolicy={data.setPolicy}
          activeMembers={data.activeMembers}
          busy={data.busy}
          pendingCount={data.pendingCount}
          onSavePolicy={(e) => { e.preventDefault(); return data.act(() => api.saveBusinessApprovalPolicy(data.policy), "Approval policy saved."); }}
          onReview={(id, decision) => setReviewing({ id, decision })}
        />
      )) : null}
      <PromptDialog
        open={!!reviewing}
        onClose={() => setReviewing(null)}
        onSubmit={submitReview}
        loading={data.busy}
        title={reviewing?.decision === "rejected" ? "Reject request" : "Approve request"}
        description="Add an optional note for the requester."
        label="Review note"
        placeholder="Optional note"
        confirmLabel={reviewing?.decision === "rejected" ? "Reject" : "Approve"}
        multiline
        quickReasons={reviewing?.decision === "rejected" ? "business-reject" : "business-approve"}
      />
    </BusinessPage>
  );
}
