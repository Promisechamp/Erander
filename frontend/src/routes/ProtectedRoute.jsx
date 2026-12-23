import { Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Lock } from "lucide-react";

import { useAuth } from "@/contexts/AuthContext";
import * as RouteStatus from "./RouteStatus.jsx";

export default function ProtectedRoute() {
  const { user, loading, authError } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  // The backend maintenance middleware responds with HTTP 503.
  const maintenanceActive = authError?.status === 503;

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
        icon={Lock}
        badge="Session guard"
        title="Verifying your session"
        message="Securely loading your account."
      />
    );
  }

  if (authError) {
    return <RouteStatus.RouteError />;
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location }}
      />
    );
  }

  return <Outlet />;
}
