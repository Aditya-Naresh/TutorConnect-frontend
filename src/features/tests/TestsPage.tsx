import { ClipboardCheck, Plus } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { LinkButton } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Badge, Card, EmptyState, ErrorState, PageHeader, Spinner, Tabs } from "@/components/ui/Display";
import { ScorePill } from "@/features/dashboard/DashboardPage";
import { fmtDate, fromNow } from "@/lib/format";
import { useTests } from "@/lib/queries";
import type { TestSummary } from "@/lib/types";
import { useMe } from "@/store/auth";

export function TestStatus({ t }: { t: TestSummary }) {
  if (t.attempt?.submitted_at) return <ScorePill pct={t.attempt.percentage} />;
  if (!t.is_published) return <Badge>Draft</Badge>;
  if (t.attempt) return <Badge tone="blue">In progress</Badge>;
  if (t.due_at && new Date(t.due_at) < new Date()) return <Badge tone="red">Overdue</Badge>;
  return <Badge tone="amber">Not taken</Badge>;
}

export function TestsPage() {
  const me = useMe();
  const navigate = useNavigate();
  const [state, setState] = useState<"pending" | "completed" | "all">(me.role === "STUDENT" ? "pending" : "all");
  const { data, isLoading, error, refetch } = useTests(state === "all" ? {} : { state });
  const isStudent = me.role === "STUDENT";

  const columns: Column<TestSummary>[] = [
    {
      key: "title",
      header: "Test",
      cell: (t) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-slate-900">{t.title}</p>
          <p className="truncate text-xs text-slate-500">{[t.subject, t.topic].filter(Boolean).join(" · ") || "—"}</p>
        </div>
      ),
    },
    isStudent
      ? { key: "tutor", header: "Tutor", cell: (t) => t.tutor.full_name, hideBelow: "md" }
      : { key: "student", header: "Student", cell: (t) => t.student.full_name },
    ...(me.role === "ADMIN" || me.role === "COORDINATOR" ? [{ key: "tutor", header: "Tutor", cell: (t: TestSummary) => t.tutor.full_name, hideBelow: "lg" as const }] : []),
    { key: "questions", header: "Questions", cell: (t) => `${t.question_count} · ${t.max_score} marks`, hideBelow: "lg" },
    { key: "due", header: "Due", cell: (t) => (t.due_at ? fmtDate(t.due_at) : "—"), hideBelow: "md" },
    { key: "status", header: "Result", cell: (t) => <TestStatus t={t} /> },
  ];

  return (
    <>
      <PageHeader
        title="Tests"
        description={isStudent ? "Quick tests from your tutors after each session" : "Post-session tests to check understanding"}
        actions={me.role === "TUTOR" && <LinkButton to="/tests/new" icon={<Plus className="size-4" />}>Create test</LinkButton>}
      />
      <Tabs
        className="mb-4"
        value={state}
        onChange={setState}
        tabs={[
          ...(isStudent ? [] : [{ value: "all" as const, label: "All" }]),
          { value: "pending", label: isStudent ? "To do" : "Awaiting submission" },
          { value: "completed", label: "Completed" },
          ...(isStudent ? [{ value: "all" as const, label: "All" }] : []),
        ]}
      />
      <Card>
        {isLoading ? (
          <Spinner />
        ) : error ? (
          <div className="p-4">
            <ErrorState error={error} onRetry={refetch} />
          </div>
        ) : (
          <DataTable
            rows={data ?? []}
            columns={columns}
            rowKey={(t) => t.id}
            onRowClick={(t) => navigate(`/tests/${t.id}`)}
            empty={
              <EmptyState
                icon={ClipboardCheck}
                title={state === "pending" && isStudent ? "No tests to take" : "No tests yet"}
                description={me.role === "TUTOR" ? "Create a test after a session to check what your student understood." : undefined}
              />
            }
            mobileCard={(t) => (
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{t.title}</p>
                  <p className="truncate text-sm text-slate-500">
                    {isStudent ? t.tutor.full_name : t.student.full_name} · {t.question_count} Qs
                    {t.due_at && !t.attempt?.submitted_at ? ` · due ${fromNow(t.due_at)}` : ""}
                  </p>
                </div>
                <TestStatus t={t} />
              </div>
            )}
          />
        )}
      </Card>
    </>
  );
}
