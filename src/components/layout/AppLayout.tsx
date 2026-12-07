import { Bell, GraduationCap, LogOut, Menu, MessageSquare, UserRound, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { Avatar } from "@/components/ui/Display";
import { api } from "@/lib/api";
import { ROLE_LABEL } from "@/lib/format";
import { queryClient } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { useAuth, useMe } from "@/store/auth";
import { NAV, type NavItem } from "./nav";
import { NotificationPanel } from "./NotificationPanel";
import { RealtimeProvider, useRealtime } from "./Realtime";

export function Brand({ className }: { className?: string }) {
  return (
    <Link to="/" className={cn("flex items-center gap-2 font-semibold text-slate-900", className)}>
      <span className="flex size-8 items-center justify-center rounded-lg bg-brand-600 text-white">
        <GraduationCap className="size-5" aria-hidden />
      </span>
      <span className="text-lg tracking-tight">TutorConnect</span>
    </Link>
  );
}

export async function signOut(navigate: (to: string) => void) {
  const refresh = useAuth.getState().refresh;
  if (refresh) api.post("/accounts/logout/", { refresh }).catch(() => undefined);
  useAuth.getState().clear();
  queryClient.clear();
  navigate("/login");
}

function NavLinks({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const { unreadChats } = useRealtime();
  const location = useLocation();
  const isActive = (to: string) => {
    const [path, query] = to.split("?");
    if (path === "/") return location.pathname === "/";
    if (!location.pathname.startsWith(path)) return false;
    return query ? location.search.includes(query) : true;
  };
  return (
    <nav className="flex flex-col gap-0.5" aria-label="Main">
      {items.map((item) => {
        const active = isActive(item.to);
        const count = item.badge === "chat" ? unreadChats : 0;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
            )}
          >
            <item.icon className={cn("size-5", active ? "text-brand-600" : "text-slate-400")} aria-hidden />
            <span className="flex-1">{item.label}</span>
            {count > 0 && <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-xs font-semibold text-white">{count}</span>}
          </NavLink>
        );
      })}
    </nav>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const me = useMe();
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-4">
        <Brand />
      </div>
      <div className="px-3 pb-2">
        <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">{ROLE_LABEL[me.role]} portal</span>
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-2">
        <NavLinks items={NAV[me.role]} onNavigate={onNavigate} />
      </div>
      <div className="border-t border-slate-200 p-3">
        <Link to="/profile" onClick={onNavigate} className="flex items-center gap-3 rounded-lg p-2 hover:bg-slate-100">
          <Avatar name={me.full_name} src={me.profile_pic} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-900">{me.full_name}</p>
            <p className="truncate text-xs text-slate-500">{me.email}</p>
          </div>
        </Link>
      </div>
    </div>
  );
}

function UserMenu() {
  const me = useMe();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-full p-0.5 hover:ring-2 hover:ring-slate-200" aria-label="Account menu">
        <Avatar name={me.full_name} src={me.profile_pic} size="sm" />
      </button>
      {open && (
        <div className="animate-fade-in absolute right-0 z-40 mt-2 w-56 rounded-xl bg-white p-1 shadow-lg ring-1 ring-slate-200">
          <div className="px-3 py-2">
            <p className="truncate text-sm font-medium">{me.full_name}</p>
            <p className="truncate text-xs text-slate-500">{ROLE_LABEL[me.role]}</p>
          </div>
          <hr className="my-1 border-slate-100" />
          <Link to="/profile" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100">
            <UserRound className="size-4" /> Profile & settings
          </Link>
          <button onClick={() => signOut(navigate)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-rose-600 hover:bg-rose-50">
            <LogOut className="size-4" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

function TopBar({ onMenu }: { onMenu: () => void }) {
  const { unreadNotifications, unreadChats } = useRealtime();
  const [panel, setPanel] = useState(false);
  const location = useLocation();
  useEffect(() => setPanel(false), [location.pathname]);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-slate-200 bg-white/90 px-3 backdrop-blur sm:px-6">
      <button onClick={onMenu} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Open menu">
        <Menu className="size-5" />
      </button>
      <Brand className="lg:hidden" />
      <div className="flex-1" />
      <Link to="/chat" className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100" aria-label="Messages">
        <MessageSquare className="size-5" />
        {unreadChats > 0 && <span className="absolute top-1 right-1 size-2.5 rounded-full bg-rose-500 ring-2 ring-white" />}
      </Link>
      <div className="relative">
        <button onClick={() => setPanel((p) => !p)} className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100" aria-label="Notifications">
          <Bell className="size-5" />
          {unreadNotifications > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-5 rounded-full bg-rose-500 px-1 text-center text-[11px] leading-5 font-semibold text-white ring-2 ring-white">
              {unreadNotifications > 9 ? "9+" : unreadNotifications}
            </span>
          )}
        </button>
        {panel && <NotificationPanel onClose={() => setPanel(false)} />}
      </div>
      <UserMenu />
    </header>
  );
}

export function AppLayout() {
  const [drawer, setDrawer] = useState(false);
  const location = useLocation();
  useEffect(() => setDrawer(false), [location.pathname, location.search]);

  return (
    <RealtimeProvider>
      <div className="min-h-dvh">
        {/* Desktop sidebar */}
        <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 border-r border-slate-200 bg-white lg:block">
          <SidebarContent />
        </aside>

        {/* Mobile drawer */}
        {drawer && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
            <div className="animate-fade-in absolute inset-0 bg-slate-900/50" onClick={() => setDrawer(false)} />
            <aside className="animate-slide-in-left absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-white shadow-xl">
              <button onClick={() => setDrawer(false)} className="absolute top-4 right-3 rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Close menu">
                <X className="size-5" />
              </button>
              <SidebarContent onNavigate={() => setDrawer(false)} />
            </aside>
          </div>
        )}

        <div className="lg:pl-64">
          <TopBar onMenu={() => setDrawer(true)} />
          <main className="mx-auto w-full max-w-7xl px-3 py-5 sm:px-6 sm:py-8">
            <Outlet />
          </main>
        </div>
      </div>
    </RealtimeProvider>
  );
}
