import { BellOff, CalendarDays, ClipboardCheck, FileText, BookOpen, Wallet, XCircle, Info } from "lucide-react";
import { useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router";
import { Spinner } from "@/components/ui/Display";
import { fromNow } from "@/lib/format";
import { useNotificationMutations, useNotifications } from "@/lib/queries";
import type { AppNotification } from "@/lib/types";
import { cn } from "@/lib/utils";

const ICONS: Record<string, typeof Info> = {
  SESSION: CalendarDays,
  UPDATE: CalendarDays,
  CANCELLATION: XCircle,
  TEST: ClipboardCheck,
  NOTE: BookOpen,
  EXAM: FileText,
  FEE: Wallet,
};

export function NotificationItem({ n, onOpen }: { n: AppNotification; onOpen?: () => void }) {
  const { markRead } = useNotificationMutations();
  const navigate = useNavigate();
  const Icon = ICONS[n.type] ?? Info;
  return (
    <button
      onClick={() => {
        if (!n.is_read) markRead.mutate(n.id);
        if (n.link) navigate(n.link);
        onOpen?.();
      }}
      className={cn("flex w-full gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-slate-50", !n.is_read && "bg-brand-50/60")}
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", n.is_read ? "text-slate-400" : "text-brand-600")} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className={cn("text-sm", n.is_read ? "text-slate-600" : "font-medium text-slate-900")}>{n.message}</p>
        <p className="mt-0.5 text-xs text-slate-400">{fromNow(n.timestamp)}</p>
      </div>
      {!n.is_read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-600" aria-label="Unread" />}
    </button>
  );
}

export function NotificationPanel({ onClose }: { onClose: () => void }) {
  const { data, isLoading } = useNotifications();
  const { markAll } = useNotificationMutations();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => !ref.current?.parentElement?.contains(e.target as Node) && onClose();
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [onClose]);

  return (
    <div
      ref={ref}
      className="animate-fade-in fixed inset-x-2 top-16 z-40 rounded-xl bg-white shadow-lg ring-1 ring-slate-200 sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96"
    >
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <h3 className="font-semibold">Notifications</h3>
        {!!data?.unread_count && (
          <button onClick={() => markAll.mutate()} className="text-sm font-medium text-brand-600 hover:text-brand-700">
            Mark all read
          </button>
        )}
      </div>
      <div className="max-h-[60dvh] overflow-y-auto p-1">
        {isLoading ? (
          <Spinner />
        ) : data?.results.length ? (
          data.results.slice(0, 12).map((n) => <NotificationItem key={n.id} n={n} onOpen={onClose} />)
        ) : (
          <div className="flex flex-col items-center py-10 text-sm text-slate-500">
            <BellOff className="mb-2 size-6 text-slate-300" />
            You're all caught up
          </div>
        )}
      </div>
      <Link to="/notifications" onClick={onClose} className="block border-t border-slate-100 py-2.5 text-center text-sm font-medium text-brand-600 hover:bg-slate-50">
        View all
      </Link>
    </div>
  );
}
