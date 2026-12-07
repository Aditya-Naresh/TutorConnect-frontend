import { ArrowLeft, ClipboardCheck, FileText, TrendingDown, TrendingUp } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Badge, Card, CardBody, CardHeader, CATEGORY_TONE, CategoryBadge, EmptyState, ErrorState, PageHeader, ProgressBar, Spinner, StatCard } from "@/components/ui/Display";
import { CATEGORY_HINT, CATEGORY_LABEL, dayjs, fmtPct } from "@/lib/format";
import { usePerformance } from "@/lib/queries";
import type { PerformanceReport, TopicPerformance } from "@/lib/types";
import { useMe } from "@/store/auth";

// Categorical slots 1–2 of the reference palette (validated adjacent pair).
const SERIES = { TEST: "#257de0", EXAM: "#f47230" } as const;

export function StudentPerformancePage() {
  const { id } = useParams();
  const me = useMe();
  const target = id ? Number(id) : "me";
  const { data, isLoading, error, refetch } = usePerformance(target);

  if (isLoading) return <Spinner />;
  if (error || !data) return <ErrorState error={error} onRetry={refetch} />;
  const own = me.role === "STUDENT";

  return (
    <div className="space-y-5">
      {!own && (
        <Link to="/performance" className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-800">
          <ArrowLeft className="size-4" /> All students
        </Link>
      )}
      <PageHeader title={own ? "My progress" : data.student_name} description={`Overall score = ${data.weights.exam * 100}% exam papers + ${data.weights.test * 100}% session tests`} />
      <Summary r={data} />
      {data.tests_taken + data.exams_recorded === 0 ? (
        <Card>
          <EmptyState
            title="Not assessed yet"
            description={own ? "Take your tutors' tests and upload your exam papers to see your progress here." : "No tests or exam papers yet."}
          />
        </Card>
      ) : (
        <>
          <Timeline r={data} />
          <div className="grid gap-5 lg:grid-cols-2">
            <Subjects r={data} />
            <div className="space-y-5">
              <Topics title="Needs work" description="Topics averaging under 60%" topics={data.weak_topics} tone="red" />
              <Topics title="Strengths" description="Topics averaging 80% or more" topics={data.strong_topics} tone="green" />
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Summary({ r }: { r: PerformanceReport }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Card className="col-span-2 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm text-slate-500">Overall score</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums">{fmtPct(r.overall_score)}</p>
          </div>
          <div className="text-right">
            <CategoryBadge category={r.category} />
            <p className="mt-1 text-xs text-slate-500">{CATEGORY_HINT[r.category]}</p>
          </div>
        </div>
        <ProgressBar value={r.overall_score} tone={r.category} className="mt-3" />
        {r.trend !== null && (
          <p className={`mt-2 flex items-center gap-1 text-sm ${r.trend >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
            {r.trend >= 0 ? <TrendingUp className="size-4" /> : <TrendingDown className="size-4" />}
            {r.trend >= 0 ? "+" : ""}
            {r.trend} pts over the last three results
          </p>
        )}
      </Card>
      <StatCard label="Test average" value={fmtPct(r.test_average)} icon={ClipboardCheck} tone="blue" hint={`${r.tests_taken} tests taken`} />
      <StatCard label="Exam average" value={fmtPct(r.exam_average)} icon={FileText} tone="amber" hint={`${r.exams_recorded} papers recorded`} />
    </div>
  );
}

interface Point {
  label: string;
  title: string;
  subject: string;
  TEST?: number;
  EXAM?: number;
}

function Timeline({ r }: { r: PerformanceReport }) {
  const [showTable, setShowTable] = useState(false);
  const points = useMemo<Point[]>(
    () =>
      r.timeline
        .filter((t) => t.percentage !== null)
        .map((t) => ({ label: dayjs(t.date).format("D MMM"), title: t.title, subject: t.subject, [t.kind]: t.percentage ?? undefined })),
    [r.timeline],
  );
  return (
    <Card>
      <CardHeader
        title="Results over time"
        description="Each point is one test or exam paper"
        action={
          <button className="text-sm font-medium text-brand-600 hover:text-brand-700" onClick={() => setShowTable((s) => !s)}>
            {showTable ? "Show chart" : "Show table"}
          </button>
        }
      />
      <CardBody>
        {showTable ? (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 uppercase">
                  <th className="py-2 pr-4">Date</th>
                  <th className="py-2 pr-4">Type</th>
                  <th className="py-2 pr-4">Title</th>
                  <th className="py-2 text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[...r.timeline].reverse().map((t, i) => (
                  <tr key={i}>
                    <td className="py-2 pr-4 whitespace-nowrap">{dayjs(t.date).format("D MMM YYYY")}</td>
                    <td className="py-2 pr-4">{t.kind === "TEST" ? "Test" : "Exam"}</td>
                    <td className="py-2 pr-4">
                      {t.title}
                      {t.subject && <span className="text-slate-500"> · {t.subject}</span>}
                    </td>
                    <td className="py-2 text-right tabular-nums">{fmtPct(t.percentage)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="h-64 sm:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} axisLine={{ stroke: "#cbd5e1" }} minTickGap={16} />
                <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} axisLine={false} unit="%" />
                <Tooltip
                  cursor={{ stroke: "#94a3b8", strokeWidth: 1 }}
                  content={({ active, payload }) => {
                    const p = payload?.[0]?.payload as Point | undefined;
                    if (!active || !p) return null;
                    const kind = p.TEST !== undefined ? "TEST" : "EXAM";
                    return (
                      <div className="rounded-lg bg-white px-3 py-2 text-sm shadow-lg ring-1 ring-slate-200">
                        <p className="font-medium text-slate-900">{p.title}</p>
                        <p className="text-slate-500">
                          {p.label} · {kind === "TEST" ? "Test" : "Exam"}
                          {p.subject && ` · ${p.subject}`}
                        </p>
                        <p className="mt-1 flex items-center gap-1.5 font-semibold text-slate-900 tabular-nums">
                          <span className="size-2 rounded-full" style={{ background: SERIES[kind] }} />
                          {fmtPct(p[kind])}
                        </p>
                      </div>
                    );
                  }}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12, color: "#475569" }} formatter={(v) => (v === "TEST" ? "Session tests" : "Exam papers")} />
                <Line dataKey="TEST" stroke={SERIES.TEST} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, stroke: "#fff", fill: SERIES.TEST }} activeDot={{ r: 6 }} connectNulls isAnimationActive={false} />
                <Line dataKey="EXAM" stroke={SERIES.EXAM} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, stroke: "#fff", fill: SERIES.EXAM }} activeDot={{ r: 6 }} connectNulls isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardBody>
    </Card>
  );
}

function Subjects({ r }: { r: PerformanceReport }) {
  return (
    <Card>
      <CardHeader title="By subject" />
      {r.subjects.length === 0 ? (
        <EmptyState title="No subject data" className="py-8" />
      ) : (
        <ul className="divide-y divide-slate-100">
          {r.subjects.map((s) => (
            <li key={s.subject} className="space-y-2 px-4 py-3 sm:px-5">
              <div className="flex items-center justify-between gap-3">
                <p className="font-medium">{s.subject}</p>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold tabular-nums">{fmtPct(s.score)}</span>
                  <Badge tone={CATEGORY_TONE[s.category]}>{CATEGORY_LABEL[s.category]}</Badge>
                </div>
              </div>
              <ProgressBar value={s.score} tone={s.category} />
              <p className="text-xs text-slate-500">
                Tests {fmtPct(s.test_average)} ({s.tests_taken}) · Exams {fmtPct(s.exam_average)} ({s.exams_recorded})
              </p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Topics({ title, description, topics, tone }: { title: string; description: string; topics: TopicPerformance[]; tone: "red" | "green" }) {
  return (
    <Card>
      <CardHeader title={title} description={description} />
      {topics.length === 0 ? (
        <p className="px-4 py-4 text-sm text-slate-500 sm:px-5">None yet.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {topics.map((t) => (
            <li key={`${t.subject}-${t.topic}`} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{t.topic}</p>
                <p className="truncate text-xs text-slate-500">
                  {t.subject} · {t.attempts} test{t.attempts === 1 ? "" : "s"}
                </p>
              </div>
              <Badge tone={tone}>{fmtPct(t.average)}</Badge>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
