import { LegalPage } from "./pages/legal";
import { lazy, Suspense, type ReactNode } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useAuth } from "./lib/auth";
import {
  useMemberships,
  useCapabilities,
  WorkspaceProvider,
  useWorkspace,
  canAccess,
} from "./lib/workspace";
import { sb, result, rpc } from "./lib/supabase";
import { Shell } from "./components/shell";
import { Loading, ErrorBox, Notice } from "./components/common";
import { AuthPage, RegistrationPage, OnboardingPage } from "./pages/auth";
import {
  DashboardPage,
  PropertiesPage,
  RoomsPage,
  TenantsPage,
} from "./pages/core";
import { BillingPage, PaymentsPage } from "./pages/billing";
import { OperationsPage } from "./pages/operations";
import {
  SubscriptionPage,
  AdminPage,
  StaffPage,
  NotificationsPage,
  SettingsPage,
  PlatformAdminPortal,
} from "./pages/account";
import { InvitationPage, TenantPortal } from "./pages/portal";
const ReportsPage = lazy(() =>
  import("./pages/reports").then((m) => ({ default: m.ReportsPage })),
);
function Guard({ path, children }: { path: string; children: ReactNode }) {
  const { t } = useTranslation();
  const w = useWorkspace();
  return canAccess(path, w.role, w.isAdmin) ? (
    children
  ) : (
    <Notice>{t("You do not have permission to view this page.")}</Notice>
  );
}
function WorkspaceApp() {
  return (
    <WorkspaceProvider>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          {[
            { path: "dashboard", element: <DashboardPage /> },
            { path: "properties", element: <PropertiesPage /> },
            { path: "rooms", element: <RoomsPage /> },
            { path: "tenants", element: <TenantsPage /> },
            { path: "billing", element: <BillingPage /> },
            { path: "payments", element: <PaymentsPage /> },
            {
              path: "reports",
              element: (
                <Suspense fallback={<Loading />}>
                  <ReportsPage />
                </Suspense>
              ),
            },
            { path: "subscription", element: <SubscriptionPage /> },
            { path: "admin", element: <AdminPage /> },
            { path: "staff", element: <StaffPage /> },
            { path: "notifications", element: <NotificationsPage /> },
            { path: "settings", element: <SettingsPage /> },
            ...(
              [
                "contracts",
                "reservations",
                "deposits",
                "expenses",
                "maintenance",
              ] as const
            ).map((path) => ({
              path,
              element: <OperationsPage module={path} />,
            })),
          ].map((r) => (
            <Route
              key={r.path}
              path={r.path}
              element={<Guard path={r.path}>{r.element}</Guard>}
            />
          ))}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
      </Routes>
    </WorkspaceProvider>
  );
}
function AuthenticatedApp() {
  const { session } = useAuth();
  const members = useMemberships(),
    cap = useCapabilities();
  const admin = useQuery({
    queryKey: ["admin", session!.user.id],
    queryFn: () => rpc<boolean>("is_platform_admin"),
  });
  const needsPortal =
    !!cap.data?.version &&
    members.isSuccess &&
    admin.isSuccess &&
    !admin.data &&
    !members.data?.length;
  const portal = useQuery({
    queryKey: ["tenant_access", session!.user.id],
    queryFn: () =>
      result(
        sb
          .from("tenant_users")
          .select("tenant_id")
          .eq("user_id", session!.user.id),
      ),
    enabled: needsPortal,
  });
  if (
    members.isPending ||
    cap.isPending ||
    admin.isPending ||
    (needsPortal && portal.isPending)
  )
    return <Loading />;
  if (members.error || cap.error || portal.error || admin.error)
    return (
      <ErrorBox
        error={members.error || cap.error || portal.error || admin.error}
      />
    );
  if (admin.data && !members.data?.length) return <PlatformAdminPortal />;
  if (members.data?.length) return <WorkspaceApp />;
  if (portal.data?.length) return <TenantPortal />;
  return <OnboardingPage />;
}
export default function App() {
  const auth = useAuth();
  const location = useLocation();
  if (location.pathname === "/terms" || location.pathname === "/privacy")
    return (
      <LegalPage kind={location.pathname === "/terms" ? "terms" : "privacy"} />
    );
  if (auth.loading) return <Loading />;
  if (auth.recovery) return <AuthPage mode="reset" />;
  if (location.pathname === "/forgot") return <AuthPage mode="forgot" />;
  if (location.pathname === "/reset") return <AuthPage mode="reset" />;
  if (location.pathname === "/invite")
    return auth.session ? <InvitationPage /> : <AuthPage mode="invite" />;
  if (auth.session) return <AuthenticatedApp />;
  return (
    <Routes>
      <Route path="/register" element={<RegistrationPage />} />
      <Route path="*" element={<AuthPage />} />
    </Routes>
  );
}
