import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo } from "react";
import { dayjs } from "@/lib/format";
import type { Session, SessionStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const STATUS_CHIP: Record<SessionStatus, string> = {
  SCHEDULED: "bg-brand-50 text-brand-700 ring-brand-200",
  ONGOING: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  COMPLETED: "bg-slate-100 text-slate-600 ring-slate-200",
  CANCELLED: "bg-rose-50 text-rose-600 ring-rose-200 line-through",
};
const STATUS_DOT: Record<SessionStatus, string> = {
  SCHEDULED: "bg-brand-500",
  ONGOING: "bg-emerald-500",
  COMPLETED: "bg-slate-400",
  CANCELLED: "bg-rose-400",
};

/** First and last visible day of the month grid (Monday-start weeks). */
export function monthRange(month: dayjs.Dayjs) {
  const first = month.startOf("month");
  const start = first.subtract((first.day() + 6) % 7, "day");
  const last = month.endOf("month");
  const end = last.add((7 - last.day()) % 7, "day").endOf("day");
  return { start, end };
}

/**
 * Month grid. On phones each day shows coloured dots and the selected day's
 * sessions are listed underneath by the parent; from `md` up sessions appear
 * as chips inside the cells.
 */
export function MonthCalendar({
  month,
  onMonthChange,
  sessions,
  selected,
  onSelect,
  onOpen,
}: {
  month: dayjs.Dayjs;
  onMonthChange: (m: dayjs.Dayjs) => void;
  sessions: Session[];
  selected: dayjs.Dayjs;
  onSelect: (d: dayjs.Dayjs) => void;
  onOpen: (s: Session) => void;
}) {
  const { start } = monthRange(month);
  const days = useMemo(() => {
    const total = monthRange(month).end.diff(start, "day") + 1;
    return Array.from({ length: total }, (_, i) => start.add(i, "day"));
  }, [month, start]);
  const byDay = useMemo(() => {
    const map = new Map<string, Session[]>();
    for (const s of sessions) {
      const key = dayjs(s.start_time).format("YYYY-MM-DD");
      map.set(key, [...(map.get(key) ?? []), s]);
    }
    for (const list of map.values()) list.sort((a, b) => a.start_time.localeCompare(b.start_time));
    return map;
  }, [sessions]);
  const today = dayjs();

  return (
    <div>
      <div className="flex items-center justify-between gap-2 px-3 py-3 sm:px-4">
        <h2 className="text-base font-semibold sm:text-lg">{month.format("MMMM YYYY")}</h2>
        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              onMonthChange(today.startOf("month"));
              onSelect(today);
            }}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
          >
            Today
          </button>
          <button onClick={() => onMonthChange(month.subtract(1, "month"))} className="rounded-lg p-2 hover:bg-slate-100" aria-label="Previous month">
            <ChevronLeft className="size-4" />
          </button>
          <button onClick={() => onMonthChange(month.add(1, "month"))} className="rounded-lg p-2 hover:bg-slate-100" aria-label="Next month">
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 border-y border-slate-200 bg-slate-50 text-center text-xs font-medium text-slate-500">
        {WEEKDAYS.map((d) => (
          <div key={d} className="py-2">
            <span className="sm:hidden">{d[0]}</span>
            <span className="hidden sm:inline">{d}</span>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-px bg-slate-200">
        {days.map((day) => {
          const key = day.format("YYYY-MM-DD");
          const items = byDay.get(key) ?? [];
          const inMonth = day.month() === month.month();
          const isToday = day.isSame(today, "day");
          const isSelected = day.isSame(selected, "day");
          return (
            <div
              key={key}
              role="button"
              tabIndex={0}
              onClick={() => onSelect(day)}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSelect(day)}
              className={cn(
                "flex min-h-14 cursor-pointer flex-col bg-white p-1 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-inset md:min-h-28 md:p-1.5",
                !inMonth && "bg-slate-50/70 text-slate-400",
                isSelected && "bg-brand-50/60",
              )}
            >
              <span
                className={cn(
                  "mx-auto flex size-7 items-center justify-center rounded-full text-sm md:mx-0",
                  isToday && "bg-brand-600 font-semibold text-white",
                  !isToday && isSelected && "font-semibold text-brand-700",
                )}
              >
                {day.date()}
              </span>
              {/* phones: dots */}
              {items.length > 0 && (
                <div className="mt-1 flex justify-center gap-0.5 md:hidden">
                  {items.slice(0, 3).map((s) => (
                    <span key={s.id} className={cn("size-1.5 rounded-full", STATUS_DOT[s.status])} />
                  ))}
                </div>
              )}
              {/* tablet+: chips */}
              <div className="mt-1 hidden flex-col gap-1 md:flex">
                {items.slice(0, 3).map((s) => (
                  <button
                    key={s.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpen(s);
                    }}
                    className={cn("truncate rounded px-1.5 py-0.5 text-left text-xs ring-1 ring-inset", STATUS_CHIP[s.status])}
                    title={`${dayjs(s.start_time).format("h:mm A")} · ${s.topic || s.subject_name || "Session"}`}
                  >
                    <span className="font-medium">{dayjs(s.start_time).format("h:mma").replace(":00", "")}</span> {s.student_name || s.topic}
                  </button>
                ))}
                {items.length > 3 && <span className="px-1 text-xs text-slate-500">+{items.length - 3} more</span>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
