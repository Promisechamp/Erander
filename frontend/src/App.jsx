import AdminNotificationsPage from "@/pages/admin/settings/AdminNotificationsPage";
import FeaturesPage from "@/pages/admin/features/FeaturesPage";
import OnboardingTour from "@/components/OnboardingTour";
import BroadcastBanner from "@/components/BroadcastBanner";
import BroadcastsPage from "@/pages/admin/broadcast/BroadcastsPage";
import { ForgotPasswordPage, ResetPasswordPage } from "@/pages/auth/PasswordPages";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Toaster from "@/components/Toaster";
import LandingPage from "@/pages/public/LandingPage";
import HowItWorksPage from "@/pages/public/HowItWorksPage";
import CookieConsent from "@/components/CookieConsent";
import Terms from "@/pages/public/legal/Terms";
import Privacy from "@/pages/public/legal/Privacy";
import { LoginPage, RegisterPage } from "@/pages/auth/AuthPages";
import AdminLoginPage from "@/pages/admin/auth/AdminLoginPage";
import { BusinessLoginPage, BusinessRegisterPage } from "@/pages/business/auth/BusinessAuthPages";
import BusinessHomePage from "@/pages/business/BusinessHomePage";
import BusinessCreateErrandPage from "@/pages/business/create-errand/BusinessCreateErrandPage";
import BusinessSettingsPage from "@/pages/business/BusinessSettingsPage";
import BusinessStaffPage from "@/pages/business/operations/BusinessStaffPage";
import BusinessBudgetsPage from "@/pages/business/operations/BusinessBudgetsPage";
import BusinessApprovalsPage from "@/pages/business/operations/BusinessApprovalsPage";
import BusinessReportsPage from "@/pages/business/BusinessReportsPage";
import BusinessInvitationAcceptPage from "@/pages/business/BusinessInvitationAcceptPage";
import DirectAssignmentsPage from "@/pages/directAssignment/DirectAssignmentsPage";
import BusinessRoute from "@/routes/BusinessRoute";
import DashboardPage from "@/pages/dashboard/DashboardPage";
import NotificationsPage from "@/pages/notification/NotificationsPage";
import ProfilePage from "@/pages/profile/ProfilePage";
import PublicProfilePage from "@/pages/profile/PublicProfilePage";
import FavoriteErrandersPage from "@/pages/favorites/FavoriteErrandersPage";
import AccountSettingsPage from "@/pages/settings/SettingsPage";
import WalletPage from "@/pages/wallet/WalletPage";
import AvailableErrandsPage from "@/features/errands/erander/available/AvailableErrandsPage";
import AvailableErrandersPage from "@/features/errands/customer/available-erranders/AvailableErrandersPage";
import EditErrandPage from "@/features/errands/creation/EditErrandPage";

import CreateErrandPage from "@/features/errands/creation/CreateErrandPage";
import ErrandsListPage from "@/features/errands/list/ErrandsListPage";
import ErrandOffers from "@/features/errands/offers-received/ErrandOffers";
import ErrandDetailsPage from "@/features/errands/details/ErrandDetails";
import OfferSubmissionPage from "@/features/offers/erander/submission/OfferSubmissionPage";
import OfferDetailsPage from "@/features/offers/erander/details/OfferDetails";
import MyOffersPage from "@/features/offers/erander/my-offers/MyOffersPage";
import PaymentCallbackPage from "@/components/PaymentCallbackPage";
import { AuthProvider } from "@/contexts/AuthContext";
import { AdminAuthProvider } from "@/contexts/AdminAuthContext";
import { BusinessAuthProvider } from "@/contexts/BusinessAuthContext";
import { ChatProvider } from "@/contexts/ChatContext";
import ThemeSync from "@/components/ThemeSync";
import ChatPage from "@/pages/chat/ChatPage";
import ProtectedRoute from "@/routes/ProtectedRoute";
import SupportCenter from "@/pages/support/SupportCenter";
import CreateSupportTicket from "@/pages/support/CreateSupportTicket";
import SupportTicketDetails from "@/pages/support/SupportTicketDetails";


//Admin
import AdminRoute from "@/routes/AdminRoute";
import AdminLayout from "@/components/layout/AdminLayout";
import AdminDashboardPage from "@/pages/admin/dashboard/DashboardPage";
import AdminAnalyticsPage from "@/pages/admin/analytics/AdminAnalyticsPage";
import UsersPage from "@/pages/admin/users/UsersPage";
import VerificationPage from "@/pages/admin/users/VerificationPage";
import BusinessesPage from "@/pages/admin/BusinessesPage";
import ErrandsPage from "@/pages/admin/errands/ErrandsPage";
import DisputesPage from "@/pages/admin/errands/DisputesPage";
import AdminWalletPage from "@/pages/admin/wallet/WalletPage";
import FinancePage from "@/pages/admin/wallet/FinancePage";
import WithdrawalsPage from "@/pages/admin/wallet/WithdrawalsPage";
import SecurityDepositsPage from "@/pages/admin/wallet/SecurityDepositsPage";
import FundReleaseManagementPage from "@/pages/admin/fundRelease/FundReleasePage";
import ReconciliationPage from "@/pages/admin/wallet/ReconciliationPage";
import AuditLogsPage from "@/pages/admin/audit-logs/AuditLogsPage";
import SettingsPage from "@/pages/admin/settings/SettingsPage";
import AdminChatsPage from "@/pages/admin/chat/AdminChatsPage";
import AdminSupportTickets from "@/pages/admin/support/AdminSupportTickets";
import AdminSupportTicketDetails from "@/pages/admin/support/AdminSupportTicketDetails";

export default function App() {
return (
<BrowserRouter>
<AuthProvider>
<AdminAuthProvider>
<BusinessAuthProvider>
<ChatProvider>
<Toaster />
<ThemeSync />
<BroadcastBanner />
<OnboardingTour />
<CookieConsent />
<Routes>
<Route path="/" element={<LandingPage />} />
<Route path="/login" element={<LoginPage />} />
<Route path="/forgot-password" element={<ForgotPasswordPage />} />
<Route path="/reset-password" element={<ResetPasswordPage />} />
<Route path="/register" element={<RegisterPage />} />

<Route path="/how-it-works" element={<HowItWorksPage />} />
<Route path="/how-it-works/:track" element={<HowItWorksPage />} />
<Route path="/how-it-works/:track/:lesson" element={<HowItWorksPage />} />
<Route path="/terms" element={<Terms />} />
<Route path="/privacy" element={<Privacy />} />

          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/business/login" element={<BusinessLoginPage />} />
          <Route path="/business/register" element={<BusinessRegisterPage />} />
          <Route path="/profiles/:profileId" element={<PublicProfilePage />} />
          <Route path="/eranders/:eranderId" element={<PublicProfilePage />} />
          <Route path="/businesses/:businessId" element={<PublicProfilePage />} />
          <Route path="/business/invitations/accept" element={<BusinessInvitationAcceptPage />} />
          <Route element={<BusinessRoute />}>
            <Route path="/business" element={<BusinessHomePage />} />
            <Route path="/business/errands" element={<ErrandsListPage />} />
            <Route path="/business/errands/new" element={<BusinessCreateErrandPage />} />
												
            <Route path="/business/errands/:errandId/offers" element={<ErrandOffers />} /> 
												
												
            <Route path="/business/errands/:errandId/edit" element={<EditErrandPage />} />
            <Route path="/business/errands/:errandId" element={<ErrandDetailsPage />} />
            <Route path="/business/activity" element={<NotificationsPage />} />
            <Route path="/business/messages" element={<ChatPage />} />
            <Route path="/business/messages/:chatId" element={<ChatPage />} />
            <Route path="/business/support" element={<SupportCenter />} />
            <Route path="/business/support/new" element={<CreateSupportTicket />} />
            <Route path="/business/support/:ticketId" element={<SupportTicketDetails />} />
            <Route path="/business/profile" element={<BusinessSettingsPage />} />
            <Route path="/business/settings" element={<BusinessSettingsPage />} />
            <Route path="/business/favorites" element={<FavoriteErrandersPage />} />
            <Route path="/business/staff" element={<BusinessStaffPage />} />
            <Route path="/business/budgets" element={<BusinessBudgetsPage />} />
            <Route path="/business/approvals" element={<BusinessApprovalsPage />} />
            <Route path="/business/operations" element={<Navigate to="/business/staff" replace />} />
            <Route path="/business/wallet" element={<WalletPage />} />
            <Route path="/business/finance" element={<Navigate to="/business/wallet" replace />} />
            <Route path="/business/errands/:errandId/available-erranders" element={<AvailableErrandersPage />} />
            <Route path="/business/reports" element={<BusinessReportsPage />} />
          </Route>
          <Route element={<AdminRoute />}>
            <Route path="/admin" element={<AdminLayout />}>
<Route path="notifications" element={<AdminNotificationsPage />} />
<Route path="features" element={<FeaturesPage />} />
<Route path="broadcasts" element={<BroadcastsPage />} />
              <Route index element={<AdminDashboardPage />} />
              <Route path="analytics" element={<AdminAnalyticsPage />} />
              <Route path="analytics/:section" element={<AdminAnalyticsPage />} />
              <Route path="users" element={<UsersPage />} />
              <Route path="errands" element={<ErrandsPage />} />
              <Route path="finance" element={<FinancePage />} />
              <Route path="wallets" element={<AdminWalletPage />} />
              <Route path="withdrawals" element={<WithdrawalsPage />} />
              <Route path="fund-releases" element={<FundReleaseManagementPage />} />
              <Route path="security-deposits" element={<SecurityDepositsPage />} />
              <Route path="disputes" element={<DisputesPage />} />
              <Route path="verification" element={<VerificationPage />} />
              <Route path="businesses" element={<BusinessesPage />} />
              <Route path="reconciliation" element={<ReconciliationPage />} />
              <Route path="audit-logs" element={<AuditLogsPage />} />
              <Route path="chats" element={<AdminChatsPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="support" element={<AdminSupportTickets />} />
              <Route path="support/:ticketId" element={<AdminSupportTicketDetails />} />
            </Route>
          </Route>

          <Route path="/payment/callback" element={<PaymentCallbackPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/dashboard/notifications" element={<NotificationsPage />} />
            <Route path="/chat" element={<ChatPage />} />
            <Route path="/chat/:chatId" element={<ChatPage />} />
            <Route path="/dashboard/profile" element={<ProfilePage />} />
            <Route path="/dashboard/eranders/:eranderId" element={<PublicProfilePage />} />
            <Route path="/dashboard/profiles/:profileId" element={<PublicProfilePage />} />
            <Route path="/dashboard/businesses/:businessId" element={<PublicProfilePage />} />
            <Route path="/dashboard/favorite-erranders" element={<FavoriteErrandersPage />} />
            <Route path="/dashboard/settings" element={<AccountSettingsPage />} />
            <Route path="/dashboard/wallet" element={<WalletPage />} />
            <Route path="/dashboard/available-errands" element={<AvailableErrandsPage />} />
            <Route path="/dashboard/erands/:errandId/available-erranders" element={<AvailableErrandersPage />} />
            <Route path="/dashboard/erands" element={<ErrandsListPage />} />
            <Route path="/dashboard/erands/:errandId/offers" element={<ErrandOffers />} />
            <Route path="/dashboard/erands/new" element={<CreateErrandPage />} />
            <Route path="/dashboard/erands/:errandId" element={<ErrandDetailsPage />} />
            <Route path="/dashboard/erands/:errandId/edit" element={<EditErrandPage />} /> 
												
            <Route path="/dashboard/available-errands/:errandId/offer" element={<OfferSubmissionPage />} />
												<Route path="/dashboard/my-offers/:offerId/edit" element={<OfferSubmissionPage mode="edit" />} />
												
            <Route path="/dashboard/my-offers/:offerId" element={<OfferDetailsPage />} />
            <Route path="/dashboard/my-offers" element={<MyOffersPage />} />
            <Route path="/dashboard/direct-assignments" element={<DirectAssignmentsPage />} />
            <Route path="/dashboard/support" element={<SupportCenter />} />
            <Route path="/dashboard/support/new" element={<CreateSupportTicket />} />
            <Route path="/dashboard/support/:ticketId" element={<SupportTicketDetails />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ChatProvider>
    </BusinessAuthProvider>
    </AdminAuthProvider>
  </AuthProvider>
</BrowserRouter>

);
}