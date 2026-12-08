import { CalendarDays, Video } from "lucide-react";
import { Link } from "react-router";
import { LinkButton } from "@/components/ui/Button";
import { Card, CardHeader, CATEGORY_TONE, EmptyState, SessionStatusBadge } from "@/components/ui/Display";
import { CATEGORY_HINT, CATEGORY_LABEL, dayjs, fmtTime } from "@/lib/format";
import { CATEGORIES, type CategoryCounts, type DashSession, type Role } from "@/lib/types";
import { cn } from "@/lib/utils";

const BAR: Record<string, string> = {
  green: "bg-emerald-500",
  blue: "bg-sky-500",
  amber: "bg-amber-500",
  red: "bg-rose-500",
  slate: "bg-slate-300",
};

/** Horizontal stacked bar plus legend of students per performance category. */
export function CategoryBreakdown({ counts, linkBase = "/performance" }: { counts: CategoryCounts; linkBase?: string }) {
  const total = CATEGORIES.reduce((sum, c) => sum + (counts[c] ?? 0), 0);
  return (
    <Card>
      <CardHeader title="Student categories" description="Based on tests (40%) and exam papers (60%)" />
      <div className="p-4 sm:p-5">
        {total === 0 ? (
          <p className="text-sm text-slate-500">No students yet.</p>
        ) : (
          <>
            <div className="flex h-3 overflow-hidden rounded-full bg-slate-100">
              {CATEGORIES.map((c) =>
                counts[c] ? <div key={c} className={BAR[CATEGORY_TONE[c]]} style={{ width: `${(counts[c] / total) * 100}%` }} title={`${CATEGORY_LABEL[c]}: ${counts[c]}`} /> : null,
              )}
            </div>
            <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {CATEGORIES.map((c) => (
                <li key={c}>
                  <Link to={`${linkBase}?category=${c}`} className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-slate-50">
                    <span className={cn("size-2.5 shrink-0 rounded-full", BAR[CATEGORY_TONE[c]])} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-slate-800">{CATEGORY_LABEL[c]}</span>
                      <span className="block text-xs text-slate-500">{CATEGORY_HINT[c]}</span>
                    </span>
                    <span className="text-sm font-semibold tabular-nums">{counts[c] ?? 0}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </Card>
  );
}

export function UpcomingSessions({ sessions, viewer }: { sessions: DashSession[]; viewer: Role }) {
  return (
    <Card>
      <CardHeader title="Upcoming sessions" action={<LinkButton to="/sessions" variant="ghost" size="sm">View all</LinkButton>} />
      {sessions.length === 0 ? (
        <EmptyState icon={CalendarDays} title="No upcoming sessions" description={viewer === "TUTOR" ? "Schedule a session with one of your students." : "Your tutor will schedule your next session."} />
      ) : (
        <ul className="divide-y divide-slate-100">
          {sessions.map((s) => {
            const live = s.status === "ONGOING";
            const day = dayjs(s.start_time);
            return (
              <li key={s.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <div className="flex w-12 shrink-0 flex-col items-center rounded-lg bg-brand-50 py-1 text-brand-700">
                  <span className="text-[10px] font-semibold uppercase">{day.format("MMM")}</span>
                  <span className="text-lg leading-none font-bold">{day.format("D")}</span>
                </div>
                <Link to={`/sessions/${s.id}`} className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-900">{s.topic || s.subject_name || "Session"}</p>
                  <p className="truncate text-sm text-slate-500">
                    {day.isSame(dayjs(), "day") ? "Today" : day.format("ddd")} · {fmtTime(s.start_time)} – {fmtTime(s.end_time)} · {viewer === "TUTOR" ? s.student_name : s.tutor_name}
                  </p>
                </Link>
                {live ? (
                  <LinkButton to={`/sessions/${s.id}/room`} size="sm" variant="success" icon={<Video className="size-4" />}>
                    Join
                  </LinkButton>
                ) : (
                  <span className="hidden sm:block">
                    <SessionStatusBadge status={s.status} />
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
