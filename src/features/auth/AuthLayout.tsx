import { BarChart3, CalendarDays, ClipboardCheck, Wallet } from "lucide-react";
import { Outlet } from "react-router";
import { Brand } from "@/components/layout/AppLayout";

const HIGHLIGHTS = [
  { icon: CalendarDays, text: "Schedule live sessions with video and a shared whiteboard" },
  { icon: ClipboardCheck, text: "Quick tests after every session to check understanding" },
  { icon: BarChart3, text: "Track each student's performance and category" },
  { icon: Wallet, text: "Stay on top of fee due dates" },
];

export function AuthLayout() {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col px-4 py-6 sm:px-8">
        <Brand />
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-sm">
            <Outlet />
          </div>
        </div>
        <p className="text-center text-xs text-slate-400">© {new Date().getFullYear()} TutorConnect</p>
      </div>
      <div className="relative hidden overflow-hidden bg-brand-900 lg:flex lg:flex-col lg:justify-center lg:px-14">
        <div className="absolute -top-24 -right-24 size-96 rounded-full bg-brand-600/40 blur-3xl" />
        <div className="absolute -bottom-32 -left-16 size-96 rounded-full bg-violet-500/30 blur-3xl" />
        <div className="relative">
          <h2 className="text-3xl font-bold tracking-tight text-white">Everything your tuition centre runs on.</h2>
          <p className="mt-3 text-brand-100">One place for admins, sales, coordinators, tutors and students.</p>
          <ul className="mt-10 space-y-5">
            {HIGHLIGHTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-4 text-brand-50">
                <span className="rounded-lg bg-white/10 p-2.5">
                  <Icon className="size-5" aria-hidden />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
