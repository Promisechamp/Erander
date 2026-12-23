import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import * as api from "@/services/business/businessWorkspaceApi";
import { useBusinessAuth } from "@/contexts/BusinessAuthContext";
import { EMPTY_POLICY } from "./OperationsSections";

/**
 * Loads only the data one standalone page needs.
 * needs: { members, budgets, approvals }
 */
export default function useOperationsData(needs) {
  const { business } = useBusinessAuth();
  const [members, setMembers] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [limits, setLimits] = useState([]);
  const [requests, setRequests] = useState([]);
  const [policy, setPolicy] = useState(EMPTY_POLICY);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const { members: wantMembers, budgets: wantBudgets, approvals: wantApprovals } = needs;

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const jobs = await Promise.allSettled([
        wantMembers || wantBudgets || wantApprovals ? api.getBusinessMembers() : Promise.resolve(null),
        wantBudgets ? api.getBusinessBudgets() : Promise.resolve(null),
        wantBudgets ? api.getBusinessMemberSpendingLimits() : Promise.resolve(null),
        wantApprovals ? api.getBusinessApprovalRequests() : Promise.resolve(null),
        wantApprovals ? api.getBusinessApprovalPolicy() : Promise.resolve(null),
      ]);
      const value = (i) => (jobs[i].status === "fulfilled" ? jobs[i].value : null);
      setMembers(value(0)?.data?.members || []);
      setBudgets(value(1)?.data?.budgets || []);
      setLimits(value(2)?.data?.limits || []);
      setRequests(value(3)?.data?.requests || []);
      setPolicy(value(4)?.data?.policy || EMPTY_POLICY);
      if (jobs.some((job) => job.status === "rejected")) {
        setError("Some of this page could not be loaded. Refresh, or contact a business administrator if it continues.");
      }
    } catch (e) {
      setError(e.message || "Unable to load this page.");
    } finally {
      setLoading(false);
    }
  }, [wantMembers, wantBudgets, wantApprovals, business?.business_id]);

  useEffect(() => { load(); }, [load]);

  const act = useCallback(async (fn, message) => {
    setBusy(true);
    setError("");
    try {
      await fn();
      toast.success(message);
      await load();
      return true;
    } catch (e) {
      setError(e.message || "Operation failed.");
      return false;
    } finally {
      setBusy(false);
    }
  }, [load]);

  const activeMembers = members.filter((m) => m.membership_status === "active");
  const pendingCount = requests.filter((r) => r.status === "pending").length;

  return { members, budgets, limits, requests, policy, setPolicy, busy, setBusy, loading, error, setError, act, activeMembers, pendingCount, reload: load };
}
