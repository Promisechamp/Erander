import { Navigate, Outlet, useLocation } from "react-router-dom";
import { BriefcaseBusiness } from "lucide-react";
import { useBusinessAuth } from "@/contexts/BusinessAuthContext";
import { WorkspaceProvider } from "@/workspaces/WorkspaceContext";
import { businessWorkspace } from "@/workspaces/business";
import { RouteLoader } from "./RouteStatus";

/**
 * Guards business routes and tells every shared page it is running inside the
 * business workspace (business data source, routes, permissions and plugins).
 */
export default function BusinessRoute() {
  const { business, loading } = useBusinessAuth();
  const location = useLocation();

  if (loading) {
    return (
      <RouteLoader
        icon={BriefcaseBusiness}
        title="Verifying business access"
        message="Loading your business workspace."
      />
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
