import { apiRequest } from "../api";

const OPTIONS = { notifyUnauthenticated: false };

export function updateBusinessProfile(payload) {
  return apiRequest("/auth/business/profile", { method: "PATCH", body: payload, ...OPTIONS });
}
export function uploadBusinessLogo(file) {
  if (!(file instanceof File)) throw new Error("Choose a business logo image first.");
  const form = new FormData();
  form.append("logo", file);
  return apiRequest("/auth/business/profile/logo", { method: "POST", body: form, ...OPTIONS });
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
export function setBusinessBudgetStatus(id,is_active){return apiRequest(`/business/operations/budgets/${id}/status`,{method:"PATCH",body:{is_active},...OPTIONS})}
export function getBusinessMemberSpendingLimits(){return apiRequest("/business/operations/member-spending-limits",OPTIONS)}
export function setBusinessMemberSpendingLimit(payload){return apiRequest("/business/operations/member-spending-limits",{method:"PUT",body:payload,...OPTIONS})}
export function getBusinessApprovalPolicy(){return apiRequest("/business/operations/approval-policy",OPTIONS)}
export function saveBusinessApprovalPolicy(payload){return apiRequest("/business/operations/approval-policy",{method:"PUT",body:payload,...OPTIONS})}
export function getBusinessApprovalRequests(){return apiRequest("/business/operations/approval-requests",OPTIONS)}
export function reviewBusinessApprovalRequest(id,payload){return apiRequest(`/business/operations/approval-requests/${id}/review`,{method:"POST",body:payload,...OPTIONS})}
export function acceptBusinessInvitation(token, account = {}){return apiRequest("/business/operations/invitations/accept",{method:"POST",body:{token,...account},notifyUnauthenticated:false})}
export function acceptExistingBusinessInvitation(token){return apiRequest("/business/operations/invitations/accept-existing",{method:"POST",body:{token},notifyUnauthenticated:false})}
export function getBusinessFinanceSummary({page=1,limit=50}={}){const query=new URLSearchParams({page:String(page),limit:String(limit)});return apiRequest(`/business/operations/finance/summary?${query}`,OPTIONS)}
export function getBusinessWallet({page=1,limit=20}={}){const query=new URLSearchParams({page:String(page),limit:String(limit)});return apiRequest(`/business/operations/wallet?${query}`,OPTIONS)}
export function initializeBusinessWalletDeposit(payload){return apiRequest("/business/operations/wallet/deposits",{method:"POST",body:payload,...OPTIONS})}
export function verifyBusinessWalletDeposit(reference){return apiRequest("/business/operations/wallet/deposits/verify",{method:"POST",body:{reference},...OPTIONS})}

export function getBusinessProcurementReport(filters = {}) {
  const query = new URLSearchParams();
  if (filters.from) query.set("from", filters.from);
  if (filters.to) query.set("to", filters.to);
  if (filters.currency) query.set("currency", filters.currency);
  if (filters.itemsPage) query.set("items_page", String(filters.itemsPage));
  if (filters.itemsLimit) query.set("items_limit", String(filters.itemsLimit));
  if (filters.itemsOnly) query.set("items_only", "true");
  const suffix = query.toString();
  return apiRequest(`/business/operations/reports/procurement${suffix ? `?${suffix}` : ""}`, OPTIONS);
}

export function getBusinessSuppliers(){return apiRequest("/business/operations/suppliers",OPTIONS)}
export function saveBusinessSupplier(payload){return apiRequest("/business/operations/suppliers",{method:"POST",body:payload,...OPTIONS})}
export function setBusinessSupplierStatus(id,status){return apiRequest(`/business/operations/suppliers/${id}/status`,{method:"PATCH",body:{status},...OPTIONS})}
