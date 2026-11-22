import { apiRequest } from "../api";

const OPTIONS = { notifyUnauthenticated: false };

export function updateBusinessProfile(payload) {
  return apiRequest("/auth/business/profile", { method: "PATCH", body: payload, ...OPTIONS });
}
export function getBusinessFavoriteErranders() {
  return apiRequest("/business/favorites/erranders", OPTIONS);
}
export function addBusinessFavoriteErander(eranderId) {
  return apiRequest(`/business/favorites/erranders/${eranderId}`, { method: "POST", body: {}, ...OPTIONS });
}
export function removeBusinessFavoriteErander(eranderId) {
  return apiRequest(`/business/favorites/erranders/${eranderId}`, { method: "DELETE", body: {}, ...OPTIONS });
}
export function getBusinessMembers(){return apiRequest("/business/operations/members",OPTIONS)}
export function inviteBusinessMember(payload){return apiRequest("/business/operations/members/invitations",{method:"POST",body:payload,...OPTIONS})}
export function updateBusinessMember(id,payload){return apiRequest(`/business/operations/members/${id}`,{method:"PATCH",body:payload,...OPTIONS})}
export function getBusinessBudgets(){return apiRequest("/business/operations/budgets",OPTIONS)}
export function createBusinessBudget(payload){return apiRequest("/business/operations/budgets",{method:"POST",body:payload,...OPTIONS})}
export function getBusinessMemberSpendingLimits(){return apiRequest("/business/operations/member-spending-limits",OPTIONS)}
export function setBusinessMemberSpendingLimit(payload){return apiRequest("/business/operations/member-spending-limits",{method:"PUT",body:payload,...OPTIONS})}
export function getBusinessApprovalPolicy(){return apiRequest("/business/operations/approval-policy",OPTIONS)}
export function saveBusinessApprovalPolicy(payload){return apiRequest("/business/operations/approval-policy",{method:"PUT",body:payload,...OPTIONS})}
export function getBusinessApprovalRequests(){return apiRequest("/business/operations/approval-requests",OPTIONS)}
export function reviewBusinessApprovalRequest(id,payload){return apiRequest(`/business/operations/approval-requests/${id}/review`,{method:"POST",body:payload,...OPTIONS})}
export function acceptBusinessInvitation(token){return apiRequest("/business/operations/invitations/accept",{method:"POST",body:{token},notifyUnauthenticated:false})}
export function getBusinessFinanceSummary(){return apiRequest("/business/operations/finance/summary",OPTIONS)}
