import { ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Navigate, Outlet, useLocation } from "react-router";
import { LinkButton } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/Display";
import type { Role } from "@/lib/types";
import { useAuth } from "@/store/auth";

export function RequireAuth() {
  const user = useAuth((s) => s.user);
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <Outlet />;
}

export function GuestOnly() {
  const user = useAuth((s) => s.user);
  return user ? <Navigate to="/" replace /> : <Outlet />;
}

export function RoleGate({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const role = useAuth((s) => s.user?.role);
  if (!role || !roles.includes(role)) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title="You don't have access to this page"
        description="This area is for a different role. If you think this is a mistake, contact your administrator."
        action={<LinkButton to="/">Back to dashboard</LinkButton>}
      />
    );
  }
  return <>{children}</>;
}
