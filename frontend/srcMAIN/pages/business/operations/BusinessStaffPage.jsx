import { useState } from "react";
import { Copy, Users } from "lucide-react";
import { toast } from "sonner";
import BusinessPage from "../components/BusinessPage";
import { Btn, Notice, Skeleton } from "@/components/ui";
import * as api from "@/services/business/businessWorkspaceApi";
import useBusinessPermissions from "../components/useBusinessPermissions";
import { BusinessHero, HeroStat, MembersTab } from "./OperationsSections";
import useOperationsData from "./useOperationsData";

export default function BusinessStaffPage() {
  const { can } = useBusinessPermissions();
  const allowed = can("manage_members");
  const data = useOperationsData({ members: allowed });
  const [passwordDrafts, setPasswordDrafts] = useState({});
  const [inviteLink, setInviteLink] = useState("");

  async function invite(payload) {
    data.setBusy(true);
    data.setError("");
    try {
      const result = await api.inviteBusinessMember(payload);
      setInviteLink(result?.data?.invitation_url || result?.data?.invitation_token || "");
      toast.success("Invitation created. Share the one-time link securely; it expires in seven days.");
    } catch (e) {
      data.setError(e.message || "Invitation failed.");
    } finally {
      data.setBusy(false);
    }
  }

  async function copyLink() {
    try { await navigator.clipboard.writeText(inviteLink); toast.success("Invitation link copied."); }
    catch { toast.error("Copy failed. Select the link and copy it manually."); }
  }

  return (
    <BusinessPage size="full">
      <BusinessHero
        eyebrow="Team"
        title="Staff & members"
        description="Invite teammates, set their role and choose exactly what each person can do."
        meta={!data.loading && allowed ? <HeroStat icon={Users} value={data.activeMembers.length} label="active staff" /> : null}
      />
      {!allowed ? <Notice tone="warning">You do not have permission to manage staff in this business. Contact a business administrator if you need access.</Notice> : null}
      {data.error ? <Notice tone="warning" onDismiss={() => data.setError("")}>{data.error}</Notice> : null}
      {inviteLink ? (
        <Notice tone="success" title="Invitation ready — share this one-time link securely" onDismiss={() => setInviteLink("")}
          action={<Btn size="xs" variant="secondary" icon={Copy} onClick={copyLink}>Copy link</Btn>}>
          <span className="break-all text-xs">{inviteLink}</span>
        </Notice>
      ) : null}
      {allowed ? (data.loading ? (
        <div className="grid gap-3 lg:grid-cols-2"><Skeleton className="h-44" /><Skeleton className="h-44" /></div>
      ) : (
        <MembersTab
          members={data.members}
          busy={data.busy}
          passwordDrafts={passwordDrafts}
          setPasswordDrafts={setPasswordDrafts}
          onUpdate={(member, payload, message = "Member access updated.") => data.act(() => api.updateBusinessMember(member.id, payload), message)}
          onInvite={invite}
        />
      )) : null}
    </BusinessPage>
  );
}
