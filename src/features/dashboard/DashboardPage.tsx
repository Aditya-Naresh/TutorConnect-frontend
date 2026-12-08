import {
  AlertTriangle,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  ClipboardCheck,
  FileText,
  GraduationCap,
  IndianRupee,
  Plus,
  UserPlus,
  Users,
  UserX,
  Wallet,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Button, LinkButton } from "@/components/ui/Button";
import { Badge, Card, CardHeader, CategoryBadge, EmptyState, ErrorState, PageHeader, ProgressBar, Spinner, StatCard } from "@/components/ui/Display";
import { CreateUserModal } from "@/features/users/CreateUserModal";
import { dayjs, fmtDate, fmtMoney, fmtPct, fromNow, ROLE_LABEL } from "@/lib/format";
import { useDashboard } from "@/lib/queries";
import type { AdminDashboard, CoordinatorDashboard, Dashboard, SalesDashboard, StudentDashboard, TutorDashboard } from "@/lib/types";
import { useMe } from "@/store/auth";
import { CategoryBreakdown, UpcomingSessions } from "./widgets";

function greeting() {
  const h = dayjs().hour();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export function DashboardPage() {
  const me = useMe();
  const { data, isLoading, error, refetch } = useDashboard<Dashboard>();

  return (
    <>
      <PageHeader title={`${greeting()}, ${me.first_name}`} description={`${ROLE_LABEL[me.role]} dashboard · ${dayjs().format("dddd, D MMMM")}`} />
      {isLoading ? (
        <Spinner />
      ) : error || !data ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : data.role === "ADMIN" ? (
        <AdminView d={data} />
      ) : data.role === "SALES" ? (
        <SalesView d={data} />
      ) : data.role === "COORDINATOR" ? (
        <CoordinatorView d={data} />
      ) : data.role === "TUTOR" ? (
        <TutorView d={data} />
      ) : (
        <StudentView d={data} />
      )}
    </>
  );
}

function AdminView({ d }: { d: AdminDashboard }) {
  const [creating, setCreating] = useState(false);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <Button icon={<UserPlus className="size-4" />} onClick={() => setCreating(true)}>
          Create account
        </Button>
        {d.unassigned_students > 0 && (
          <LinkButton to="/users?role=STUDENT&unassigned=1" variant="outline" icon={<AlertTriangle className="size-4" />}>
            {d.unassigned_students} without a tutor
          </LinkButton>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Students" value={d.users_by_role.STUDENT} icon={GraduationCap} hint={`+${d.new_students_this_month} this month`} />
        <StatCard label="Tutors" value={d.users_by_role.TUTOR} icon={Users} tone="violet" />
        <StatCard label="Upcoming sessions" value={d.sessions.upcoming} icon={CalendarClock} tone="blue" hint={`${d.sessions.ongoing} live now`} />
        <StatCard label="Completed this month" value={d.sessions.completed_this_month} icon={CalendarCheck} tone="green" hint={`${d.sessions.cancelled_this_month} cancelled`} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <FeeOverview fees={d.fees} />
        <CategoryBreakdown counts={d.categories} />
      </div>
      <Card>
        <CardHeader title="Team" description="Accounts by role" />
        <ul className="grid grid-cols-2 gap-px bg-slate-100 sm:grid-cols-5">
          {(Object.keys(d.users_by_role) as (keyof typeof d.users_by_role)[]).map((role) => (
            <li key={role} className="bg-white px-4 py-3">
              <p className="text-xs text-slate-500">{ROLE_LABEL[role]}</p>
              <p className="text-xl font-semibold tabular-nums">{d.users_by_role[role]}</p>
            </li>
          ))}
        </ul>
        {d.blocked_users > 0 && (
          <p className="flex items-center gap-2 border-t border-slate-100 px-4 py-2.5 text-sm text-slate-500 sm:px-5">
            <UserX className="size-4" /> {d.blocked_users} blocked account{d.blocked_users === 1 ? "" : "s"}
          </p>
        )}
      </Card>
      <CreateUserModal open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}

function FeeOverview({ fees }: { fees: AdminDashboard["fees"] }) {
  return (
    <Card>
      <CardHeader title="Fees" action={<LinkButton to="/fees" variant="ghost" size="sm">Open fees</LinkButton>} />
      <dl className="grid grid-cols-2 gap-px bg-slate-100">
        {[
          { label: "Outstanding", value: fmtMoney(fees.total_outstanding), sub: `${fees.pending_count} pending` },
          { label: "Overdue", value: fmtMoney(fees.overdue_amount), sub: `${fees.overdue_count} fees · ${fees.students_with_overdue} students`, danger: fees.overdue_count > 0 },
          { label: "Due in 7 days", value: fmtMoney(fees.due_this_week_amount), sub: `${fees.due_this_week_count} fees` },
          { label: "Collected this month", value: fmtMoney(fees.collected_this_month) },
        ].map((item) => (
          <div key={item.label} className="bg-white px-4 py-3 sm:px-5">
            <dt className="text-xs text-slate-500">{item.label}</dt>
            <dd className={item.danger ? "text-lg font-semibold text-rose-600 tabular-nums" : "text-lg font-semibold tabular-nums"}>{item.value}</dd>
            {item.sub && <dd className="text-xs text-slate-500">{item.sub}</dd>}
          </div>
        ))}
      </dl>
    </Card>
  );
}

function SalesView({ d }: { d: SalesDashboard }) {
  const [creating, setCreating] = useState(false);
  return (
    <div className="space-y-5">
      <Button icon={<UserPlus className="size-4" />} onClick={() => setCreating(true)} size="lg" className="w-full sm:w-auto">
        Add a new student
      </Button>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Students you added" value={d.students_created} icon={UserPlus} />
        <StatCard label="Added this month" value={d.students_created_this_month} icon={CalendarCheck} tone="green" />
        <StatCard label="Total students" value={d.total_students} icon={GraduationCap} tone="violet" />
        <StatCard label="Awaiting a tutor" value={d.unassigned_students} icon={AlertTriangle} tone={d.unassigned_students ? "amber" : "slate"} />
      </div>
      <Card>
        <CardHeader title="Recently added students" action={<LinkButton to="/users?role=STUDENT" variant="ghost" size="sm">All students</LinkButton>} />
        {d.recent_students.length === 0 ? (
          <EmptyState icon={GraduationCap} title="No students yet" description="Students you add will appear here." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {d.recent_students.map((s) => (
              <li key={s.id}>
                <Link to={`/users/${s.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50 sm:px-5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{s.full_name}</p>
                    <p className="truncate text-sm text-slate-500">
                      {s.grade ? `Grade ${s.grade} · ` : ""}
                      {fromNow(s.date_joined)}
                    </p>
                  </div>
                  {s.has_tutor ? <Badge tone="green">Tutor assigned</Badge> : <Badge tone="amber">Needs tutor</Badge>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <CreateUserModal open={creating} onClose={() => setCreating(false)} defaultRole="STUDENT" />
    </div>
  );
}

function CoordinatorView({ d }: { d: CoordinatorDashboard }) {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Overdue" value={fmtMoney(d.fees.overdue_amount)} icon={AlertTriangle} tone="red" hint={`${d.fees.overdue_count} fees · ${d.fees.students_with_overdue} students`} />
        <StatCard label="Due in 7 days" value={fmtMoney(d.fees.due_this_week_amount)} icon={CalendarClock} tone="amber" hint={`${d.fees.due_this_week_count} fees`} />
        <StatCard label="Collected this month" value={fmtMoney(d.fees.collected_this_month)} icon={IndianRupee} tone="green" />
        <StatCard label="Exam papers to review" value={d.exam_papers_pending_review} icon={FileText} tone="violet" hint={`${d.total_students} students · ${d.sessions_today} sessions today`} />
      </div>
      <div className="grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader title="Overdue fees" description="Oldest first" action={<LinkButton to="/fees?status=OVERDUE" variant="ghost" size="sm">Manage</LinkButton>} />
          {d.overdue_fees.length === 0 ? (
            <EmptyState icon={Wallet} title="Nothing overdue" description="All fees are on track." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {d.overdue_fees.map((f) => (
                <li key={f.id}>
                  <Link to={`/fees?fee=${f.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50 sm:px-5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{f.student_name}</p>
                      <p className="truncate text-sm text-slate-500">
                        {f.title} · due {fmtDate(f.due_date)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold tabular-nums">{fmtMoney(f.amount)}</p>
                      <p className="text-xs font-medium text-rose-600">{f.days_overdue}d overdue</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <div className="lg:col-span-2">
          <CategoryBreakdown counts={d.categories} />
        </div>
      </div>
    </div>
  );
}

function TutorView({ d }: { d: TutorDashboard }) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <LinkButton to="/sessions?new=1" icon={<Plus className="size-4" />}>
          Schedule session
        </LinkButton>
        <LinkButton to="/tests/new" variant="secondary" icon={<ClipboardCheck className="size-4" />}>
          Create test
        </LinkButton>
        <LinkButton to="/notes?new=1" variant="secondary" icon={<BookOpen className="size-4" />}>
          Share notes
        </LinkButton>
      </div>
      {d.completed_without_test > 0 && (
        <Link to="/sessions?status=COMPLETED" className="flex items-center gap-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
          <AlertTriangle className="size-5 shrink-0" />
          <span>
            <strong>{d.completed_without_test}</strong> completed session{d.completed_without_test === 1 ? " has" : "s have"} no test yet. Add a quick test to check understanding.
          </span>
        </Link>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="My students" value={d.student_count} icon={GraduationCap} />
        <StatCard label="Sessions today" value={d.sessions_today} icon={CalendarClock} tone="blue" />
        <StatCard label="Sessions without test" value={d.completed_without_test} icon={ClipboardCheck} tone={d.completed_without_test ? "amber" : "slate"} />
        <StatCard label="Exam papers to review" value={d.exam_papers_pending_review} icon={FileText} tone="violet" />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <UpcomingSessions sessions={d.upcoming_sessions} viewer="TUTOR" />
        <Card>
          <CardHeader title="Recent test results" action={<LinkButton to="/tests" variant="ghost" size="sm">All tests</LinkButton>} />
          {d.recent_attempts.length === 0 ? (
            <EmptyState icon={ClipboardCheck} title="No submissions yet" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {d.recent_attempts.map((a) => (
                <li key={a.id}>
                  <Link to={`/tests/${a.test_id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50 sm:px-5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{a.student_name}</p>
                      <p className="truncate text-sm text-slate-500">
                        {a.test_title} · {fromNow(a.submitted_at)}
                      </p>
                    </div>
                    <ScorePill pct={a.percentage} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <CategoryBreakdown counts={d.categories} />
    </div>
  );
}

export function ScorePill({ pct }: { pct: number | null }) {
  const tone = pct === null ? "slate" : pct >= 85 ? "green" : pct >= 70 ? "blue" : pct >= 50 ? "amber" : "red";
  return <Badge tone={tone}>{fmtPct(pct)}</Badge>;
}

function StudentView({ d }: { d: StudentDashboard }) {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="col-span-2 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm text-slate-500">Overall performance</p>
              <p className="mt-1 text-3xl font-semibold tabular-nums">{fmtPct(d.performance.score)}</p>
            </div>
            <CategoryBadge category={d.performance.category} />
          </div>
          <ProgressBar value={d.performance.score} tone={d.performance.category} className="mt-3" />
          <Link to="/performance/me" className="mt-3 inline-block text-sm font-medium text-brand-600">
            See detailed progress →
          </Link>
        </Card>
        <StatCard label="Sessions completed" value={d.sessions_completed} icon={CalendarCheck} tone="green" />
        <StatCard label="Exam papers" value={d.exam_papers} icon={FileText} tone="violet" hint={<Link to="/exam-papers?upload=1" className="font-medium text-brand-600">Upload a paper</Link>} />
      </div>
      {d.next_fee && (
        <Link
          to="/fees"
          className={
            d.next_fee.is_overdue
              ? "flex items-center gap-3 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-900 ring-1 ring-rose-200"
              : "flex items-center gap-3 rounded-xl bg-sky-50 px-4 py-3 text-sm text-sky-900 ring-1 ring-sky-200"
          }
        >
          <Wallet className="size-5 shrink-0" />
          <span className="min-w-0 flex-1">
            <strong>{d.next_fee.title}</strong> · {fmtMoney(d.next_fee.amount)} {d.next_fee.is_overdue ? "was due" : "due"} {fmtDate(d.next_fee.due_date)}
          </span>
        </Link>
      )}
      <div className="grid gap-5 lg:grid-cols-2">
        <UpcomingSessions sessions={d.upcoming_sessions} viewer="STUDENT" />
        <Card>
          <CardHeader title="Tests to take" action={<LinkButton to="/tests" variant="ghost" size="sm">All tests</LinkButton>} />
          {d.pending_tests.length === 0 ? (
            <EmptyState icon={ClipboardCheck} title="You're all caught up" description="New tests from your tutors will show up here." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {d.pending_tests.map((t) => (
                <li key={t.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{t.title}</p>
                    <p className="truncate text-sm text-slate-500">
                      {[t.subject, t.topic].filter(Boolean).join(" · ") || t.tutor_name}
                      {t.due_at && ` · due ${fromNow(t.due_at)}`}
                    </p>
                  </div>
                  <LinkButton to={`/tests/${t.id}`} size="sm">
                    Start
                  </LinkButton>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <Card>
        <CardHeader title="Latest notes" action={<LinkButton to="/notes" variant="ghost" size="sm">All notes</LinkButton>} />
        {d.recent_notes.length === 0 ? (
          <EmptyState icon={BookOpen} title="No notes shared yet" />
        ) : (
          <ul className="grid gap-px bg-slate-100 sm:grid-cols-2">
            {d.recent_notes.map((n) => (
              <li key={n.id} className="bg-white">
                <Link to={`/notes?open=${n.id}`} className="block px-4 py-3 hover:bg-slate-50 sm:px-5">
                  <p className="flex items-center gap-2 truncate font-medium">
                    {n.is_pinned && <Badge tone="amber">Pinned</Badge>}
                    {n.title}
                  </p>
                  <p className="truncate text-sm text-slate-500">
                    {[n.subject, n.author_name].filter(Boolean).join(" · ")} · {fromNow(n.created_at)}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
