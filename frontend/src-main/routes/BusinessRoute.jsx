import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useBusinessAuth } from "@/contexts/BusinessAuthContext";
import { WorkspaceProvider } from "@/workspaces/WorkspaceContext";
import { businessWorkspace } from "@/workspaces/business";

/**
 * Guards business routes and tells every shared page it is running inside the
 * business workspace (business data source, routes, permissions and plugins).
 */
export default function BusinessRoute() {
  const { business, loading } = useBusinessAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-offwhite">
        <p className="text-sm font-semibold text-content-muted">Verifying business access…</p>
      </div>
    );
  }

  return business ? (
    <WorkspaceProvider workspace={businessWorkspace}>
      <Outlet />
    </WorkspaceProvider>
  ) : (
    <Navigate to="/business/login" replace state={{ from: location }} />
  );
}
