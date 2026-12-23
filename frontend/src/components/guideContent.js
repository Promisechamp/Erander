const item = (title, text, where, to, tour = false) => ({ title, text, where, to, tour });

export const GUIDES = {
  personal: [
    item("Post an errand", "Describe the task, add the items and locations, then publish it.", "Errands, then New errand", "/dashboard/erands/new", true),
    item("Choose an erander", "Compare offers, counter a price, and assign once you agree. After you counter, wait for the erander to accept.", "My errands", "/dashboard/erands", true),
    item("Earn as an erander", "Browse errands, send an offer, or accept a customer's counter.", "Available errands", "/dashboard/available-errands", true),
    item("Track your offers", "See each offer's status and reply to counters.", "My offers", "/dashboard/my-offers"),
    item("Wallet and payments", "Check balances and payment records.", "Wallet", "/dashboard/wallet", true),
    item("Get help", "Open a support ticket and follow the replies.", "Support", "/dashboard/support"),
    item("Change your password", "Enter your current password, then the new one.", "Settings", "/dashboard/settings"),
  ],
  business: [
    item("Create an errand", "Post work on behalf of your business.", "Errands, then New", "/business/errands/new", true),
    item("Manage your team", "Invite staff and set their roles.", "Staff", "/business/staff", true),
    item("Approvals and budgets", "Review requests and keep spending within limits.", "Approvals and Budgets", "/business/approvals", true),
    item("Wallet and finance", "Fund the business wallet and review records.", "Wallet", "/business/wallet", true),
    item("Messages", "Chat with eranders about your errands.", "Messages", "/business/messages"),
    item("Settings", "Update preferences and your password.", "Settings", "/business/settings"),
  ],
  admin: [
    item("Users and verification", "Review accounts and email a user from their profile window.", "Users", "/admin/users", true),
    item("Money", "Handle withdrawals, fund releases and reconciliation.", "Finance", "/admin/finance", true),
    item("Disputes and support", "Resolve disputes and answer tickets.", "Disputes and Support", "/admin/disputes", true),
    item("Broadcasts", "Publish announcements or switch on maintenance.", "Broadcasts", "/admin/broadcasts", true),
    item("Reports", "View platform analytics.", "Analytics", "/admin/analytics"),
  ],
};

export function audienceFor(pathname) {
  if (/\/(login|register|invitations)/.test(pathname)) return null;
  if (pathname.startsWith("/admin")) return "admin";
  if (pathname.startsWith("/business")) return "business";
  return pathname.startsWith("/dashboard") ? "personal" : null;
}
