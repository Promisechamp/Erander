import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Lock } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { RouteError, RouteLoader } from "./RouteStatus";

export default function ProtectedRoute() {
  const { user, loading, authError } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <RouteLoader
        icon={Lock}
        title="Verifying your session"
        message="Securely loading your account."
      />
    );
  }

  if (authError) return <RouteError />;

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}
