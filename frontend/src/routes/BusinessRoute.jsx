import { Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { BriefcaseBusiness } from "lucide-react";

import { useBusinessAuth } from "@/contexts/BusinessAuthContext";
import { WorkspaceProvider } from "@/workspaces/WorkspaceContext";
import { businessWorkspace } from "@/workspaces/business";
import * as RouteStatus from "./RouteStatus.jsx";

export default function BusinessRoute() {
  const { business, loading, maintenance, authError } = useBusinessAuth();
  const location = useLocation();
  const navigate = useNavigate();

  // Maintenance takes priority over authentication errors.
  const maintenanceActive = maintenance || authError?.status === 503;

  if (maintenanceActive) {
    return (
      <RouteStatus.RouteError
        variant="maintenance"
        image="/images/broadcast-lockout.png"
        badge="Service interruption"
        title="Erander is temporarily unavailable"
        message="Erander is currently undergoing maintenance. We're working to restore access as soon as possible. Please check back shortly."
        actionLabel="Try again"
        secondaryLabel="Home"
        onSecondary={() => navigate("/", { replace: true })}
      />
    );
  }

  if (loading) {
    return (
      <RouteStatus.RouteLoader
        icon={BriefcaseBusiness}
        badge="Business guard"
        title="Verifying business access"
        message="Loading your business workspace."
      />
    );
  }

  if (authError) {
    return <RouteStatus.RouteError />;
  }

  if (!business) {
    return (
      <Navigate
        to="/business/login"
        replace
        state={{ from: location }}
      />
    );
  }

  return (
    <WorkspaceProvider workspace={businessWorkspace}>
      <Outlet />
    </WorkspaceProvider>
  );
}
