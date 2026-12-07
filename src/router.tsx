import { lazy, Suspense, type ComponentType } from "react";
import { createBrowserRouter, Navigate, useRouteError } from "react-router";
import { AppLayout } from "@/components/layout/AppLayout";
import { GuestOnly, RequireAuth, RoleGate } from "@/components/layout/guards";
import { LinkButton } from "@/components/ui/Button";
import { EmptyState, Spinner } from "@/components/ui/Display";
import type { Role } from "@/lib/types";
import { AuthLayout } from "@/features/auth/AuthLayout";
import { LoginPage } from "@/features/auth/LoginPage";
import { ForgotPasswordPage } from "@/features/auth/ForgotPasswordPage";
import { SetPasswordPage } from "@/features/auth/SetPasswordPage";
import { DashboardPage } from "@/features/dashboard/DashboardPage";

// Feature pages are code-split so phones only download what they open.
const page = (loader: () => Promise<Record<string, unknown>>, name: string) => {
  const Component = lazy(async () => ({ default: (await loader())[name] as ComponentType }));
  return (
    <Suspense fallback={<Spinner />}>
      <Component />
    </Suspense>
  );
};

const gated = (roles: Role[], element: React.ReactNode) => <RoleGate roles={roles}>{element}</RoleGate>;

const MANAGERS: Role[] = ["ADMIN", "SALES", "COORDINATOR"];
const ACADEMIC_VIEWERS: Role[] = ["ADMIN", "COORDINATOR", "TUTOR", "STUDENT"];

function RouteError() {
  const error = useRouteError() as { status?: number } | undefined;
  return (
    <div className="p-6">
      <EmptyState
        title={error?.status === 404 ? "Page not found" : "Something went wrong"}
        description={error?.status === 404 ? "The page you're looking for doesn't exist." : "Please reload the page or try again later."}
        action={<LinkButton to="/">Go to dashboard</LinkButton>}
      />
    </div>
  );
}

export const router = createBrowserRouter([
  {
    errorElement: <RouteError />,
    children: [
      {
        element: <GuestOnly />,
        children: [
          {
            element: <AuthLayout />,
            children: [
              { path: "/login", element: <LoginPage /> },
              { path: "/forgot-password", element: <ForgotPasswordPage /> },
            ],
          },
        ],
      },
      // Invite and reset links work whether or not someone is signed in on this device.
      {
        element: <AuthLayout />,
        children: [
          { path: "/set-password/:uid/:token", element: <SetPasswordPage mode="invite" /> },
          { path: "/reset-password/:uid/:token", element: <SetPasswordPage mode="reset" /> },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppLayout />,
            children: [
              { path: "/", element: <DashboardPage /> },
              { path: "/users", element: gated(MANAGERS, page(() => import("@/features/users/UsersPage"), "UsersPage")) },
              { path: "/users/:id", element: gated(MANAGERS, page(() => import("@/features/users/UserDetailPage"), "UserDetailPage")) },
              { path: "/my-students", element: gated(["TUTOR"], page(() => import("@/features/users/MyStudentsPage"), "MyStudentsPage")) },
              { path: "/sessions", element: gated(ACADEMIC_VIEWERS, page(() => import("@/features/sessions/SessionsPage"), "SessionsPage")) },
              { path: "/sessions/:id", element: gated(ACADEMIC_VIEWERS, page(() => import("@/features/sessions/SessionDetailPage"), "SessionDetailPage")) },
              { path: "/sessions/:id/room", element: gated(["TUTOR", "STUDENT"], page(() => import("@/features/sessions/SessionRoomPage"), "SessionRoomPage")) },
              { path: "/tests", element: gated(ACADEMIC_VIEWERS, page(() => import("@/features/tests/TestsPage"), "TestsPage")) },
              { path: "/tests/new", element: gated(["TUTOR"], page(() => import("@/features/tests/TestBuilderPage"), "TestBuilderPage")) },
              { path: "/tests/:id", element: gated(ACADEMIC_VIEWERS, page(() => import("@/features/tests/TestDetailPage"), "TestDetailPage")) },
              { path: "/tests/:id/edit", element: gated(["TUTOR"], page(() => import("@/features/tests/TestBuilderPage"), "TestBuilderPage")) },
              { path: "/notes", element: gated(ACADEMIC_VIEWERS, page(() => import("@/features/notes/NotesPage"), "NotesPage")) },
              { path: "/exam-papers", element: gated(ACADEMIC_VIEWERS, page(() => import("@/features/exams/ExamPapersPage"), "ExamPapersPage")) },
              { path: "/performance", element: gated(["ADMIN", "COORDINATOR", "TUTOR"], page(() => import("@/features/performance/PerformanceOverviewPage"), "PerformanceOverviewPage")) },
              { path: "/performance/me", element: gated(["STUDENT"], page(() => import("@/features/performance/StudentPerformancePage"), "StudentPerformancePage")) },
              { path: "/performance/:id", element: gated(["ADMIN", "COORDINATOR", "TUTOR"], page(() => import("@/features/performance/StudentPerformancePage"), "StudentPerformancePage")) },
              { path: "/fees", element: gated(["ADMIN", "COORDINATOR", "STUDENT"], page(() => import("@/features/fees/FeesPage"), "FeesPage")) },
              { path: "/chat", element: page(() => import("@/features/chat/ChatPage"), "ChatPage") },
              { path: "/chat/:userId", element: page(() => import("@/features/chat/ChatPage"), "ChatPage") },
              { path: "/notifications", element: page(() => import("@/features/notifications/NotificationsPage"), "NotificationsPage") },
              { path: "/profile", element: page(() => import("@/features/profile/ProfilePage"), "ProfilePage") },
              // Old URLs from the previous version
              { path: "/home", element: <Navigate to="/" replace /> },
              { path: "/timeslots", element: <Navigate to="/sessions" replace /> },
              { path: "*", element: <RouteError /> },
            ],
          },
        ],
      },
    ],
  },
]);
