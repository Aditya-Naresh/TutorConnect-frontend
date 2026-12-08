import { CalendarDays, Plus, Video } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardHeader, EmptyState, ErrorState, PageHeader, SessionStatusBadge, Spinner, Tabs } from "@/components/ui/Display";
import { dayjs, fmtTime } from "@/lib/format";
import { useSessions, type SessionFilters } from "@/lib/queries";
import type { Role, Session } from "@/lib/types";
import { useMe } from "@/store/auth";
import { MonthCalendar, monthRange } from "./Calendar";
import { SessionFormModal } from "./SessionFormModal";

type View = "calendar" | "upcoming" | "past";

export function counterpart(s: Session, role: Role) {
  if (role === "TUTOR") return s.student_name;
  if (role === "STUDENT") return s.tutor_name;
  return `${s.tutor_name} → ${s.student_name}`;
}

export function SessionRow({ s, role, showDate = true }: { s: Session; role: Role; showDate?: boolean }) {
  const start = dayjs(s.start_time);
  return (
    <li className="flex items-center gap-3 px-4 py-3 sm:px-5">
      {showDate && (
        <div className="flex w-12 shrink-0 flex-col items-center rounded-lg bg-slate-100 py-1 text-slate-700">
          <span className="text-[10px] font-semibold uppercase">{start.format("MMM")}</span>
          <span className="text-lg leading-none font-bold">{start.format("D")}</span>
        </div>
      )}
      <Link to={`/sessions/${s.id}`} className="min-w-0 flex-1">
        <p className="truncate font-medium text-slate-900">{s.topic || s.subject_name || "Tuition session"}</p>
        <p className="truncate text-sm text-slate-500">
          {fmtTime(s.start_time)} – {fmtTime(s.end_time)} · {counterpart(s, role)}
          {s.subject_name && s.topic ? ` · ${s.subject_name}` : ""}
        </p>
      </Link>
      {s.status === "ONGOING" && (role === "TUTOR" || role === "STUDENT") ? (
        <LinkButton to={`/sessions/${s.id}/room`} size="sm" variant="success" icon={<Video className="size-4" />}>
          Join
        </LinkButton>
      ) : (
        <SessionStatusBadge status={s.status} />
      )}
    </li>
  );
}

export function SessionsPage() {
  const me = useMe();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const view = (params.get("view") as View) || "calendar";
  const [month, setMonth] = useState(() => dayjs().startOf("month"));
  const [selected, setSelected] = useState(() => dayjs());
  const creating = params.get("new") === "1";
  const defaultStudent = params.get("student") ? Number(params.get("student")) : undefined;
  const statusFilter = params.get("status") ?? undefined;

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const range = monthRange(month);
  const filters: SessionFilters =
    view === "calendar"
      ? { from: range.start.toISOString(), to: range.end.toISOString() }
      : view === "upcoming"
        ? { upcoming: true }
        : { past: true, status: statusFilter };
  const { data, isLoading, isFetching, error, refetch } = useSessions(filters);
  const sessions = data ?? [];
  const dayItems = sessions.filter((s) => dayjs(s.start_time).isSame(selected, "day")).sort((a, b) => a.start_time.localeCompare(b.start_time));

  return (
    <>
      <PageHeader
        title="Sessions"
        description={me.role === "TUTOR" ? "Schedule and run your tuition sessions" : me.role === "STUDENT" ? "Your classes with your tutors" : "All tuition sessions at the centre"}
        actions={
          me.role === "TUTOR" && (
            <Button icon={<Plus className="size-4" />} onClick={() => setParam("new", "1")}>
              Schedule session
            </Button>
          )
        }
      />
      <Tabs
        className="mb-4"
        value={view}
        onChange={(v) => {
          const next = new URLSearchParams(params);
          next.set("view", v);
          next.delete("status");
          setParams(next, { replace: true });
        }}
        tabs={[
          { value: "calendar", label: "Calendar" },
          { value: "upcoming", label: "Upcoming" },
          { value: "past", label: "Past" },
        ]}
      />

      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : view === "calendar" ? (
        <div className="grid gap-5 xl:grid-cols-[1fr_20rem]">
          <Card className={isFetching ? "overflow-hidden opacity-80" : "overflow-hidden"}>
            <MonthCalendar month={month} onMonthChange={setMonth} sessions={sessions} selected={selected} onSelect={setSelected} onOpen={(s) => navigate(`/sessions/${s.id}`)} />
          </Card>
          <Card className="self-start">
            <CardHeader
              title={selected.isSame(dayjs(), "day") ? "Today" : selected.format("dddd, D MMM")}
              description={`${dayItems.length} session${dayItems.length === 1 ? "" : "s"}`}
              action={
                me.role === "TUTOR" &&
                !selected.isBefore(dayjs(), "day") && (
                  <Button size="sm" variant="outline" icon={<Plus className="size-4" />} onClick={() => setParam("new", "1")}>
                    Add
                  </Button>
                )
              }
            />
            {isLoading ? (
              <Spinner />
            ) : dayItems.length === 0 ? (
              <EmptyState icon={CalendarDays} title="Nothing scheduled" className="py-8" />
            ) : (
              <ul className="divide-y divide-slate-100">
                {dayItems.map((s) => (
                  <SessionRow key={s.id} s={s} role={me.role} showDate={false} />
                ))}
              </ul>
            )}
          </Card>
        </div>
      ) : (
        <Card>
          {view === "past" && (
            <div className="border-b border-slate-100 p-3">
              <Tabs
                value={statusFilter ?? "ALL"}
                onChange={(v) => setParam("status", v === "ALL" ? null : v)}
                tabs={[
                  { value: "ALL", label: "All" },
                  { value: "COMPLETED", label: "Completed" },
                  { value: "CANCELLED", label: "Cancelled" },
                ]}
              />
            </div>
          )}
          {isLoading ? (
            <Spinner />
          ) : sessions.length === 0 ? (
            <EmptyState icon={CalendarDays} title={view === "upcoming" ? "No upcoming sessions" : "No past sessions"} />
          ) : (
            <ul className="divide-y divide-slate-100">
              {sessions.map((s) => (
                <SessionRow key={s.id} s={s} role={me.role} />
              ))}
            </ul>
          )}
        </Card>
      )}

      {me.role === "TUTOR" && (
        <SessionFormModal
          open={creating}
          defaultStudent={defaultStudent}
          defaultDate={view === "calendar" && !selected.isSame(dayjs(), "day") ? selected.format("YYYY-MM-DD") : undefined}
          onClose={() => {
            const next = new URLSearchParams(params);
            next.delete("new");
            next.delete("student");
            setParams(next, { replace: true });
          }}
          onSaved={(s) => {
            setMonth(dayjs(s.start_time).startOf("month"));
            setSelected(dayjs(s.start_time));
          }}
        />
      )}
    </>
  );
}
