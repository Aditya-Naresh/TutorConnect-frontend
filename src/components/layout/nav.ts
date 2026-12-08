import {
  BarChart3,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  FileText,
  GraduationCap,
  LayoutDashboard,
  MessageSquare,
  UserCog,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/lib/types";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Count shown as a badge, keyed by a live counter name. */
  badge?: "chat";
}

const dashboard: NavItem = { to: "/", label: "Dashboard", icon: LayoutDashboard };
const messages: NavItem = { to: "/chat", label: "Messages", icon: MessageSquare, badge: "chat" };
const sessions: NavItem = { to: "/sessions", label: "Sessions", icon: CalendarDays };
const notes: NavItem = { to: "/notes", label: "Notes", icon: BookOpen };
const exams: NavItem = { to: "/exam-papers", label: "Exam papers", icon: FileText };
const fees: NavItem = { to: "/fees", label: "Fees", icon: Wallet };
const performance: NavItem = { to: "/performance", label: "Performance", icon: BarChart3 };

export const NAV: Record<Role, NavItem[]> = {
  ADMIN: [
    dashboard,
    { to: "/users?role=STUDENT", label: "Students", icon: GraduationCap },
    { to: "/users?role=TUTOR", label: "Tutors", icon: Users },
    { to: "/users?role=STAFF", label: "Staff", icon: UserCog },
    sessions,
    performance,
    exams,
    fees,
    notes,
    messages,
  ],
  SALES: [
    dashboard,
    { to: "/users?role=STUDENT", label: "Students", icon: GraduationCap },
    { to: "/users?role=TUTOR", label: "Tutors", icon: Users },
    messages,
  ],
  COORDINATOR: [
    dashboard,
    fees,
    { to: "/users?role=STUDENT", label: "Students", icon: GraduationCap },
    performance,
    exams,
    sessions,
    notes,
    messages,
  ],
  TUTOR: [
    dashboard,
    { to: "/my-students", label: "My students", icon: GraduationCap },
    sessions,
    { to: "/tests", label: "Tests", icon: ClipboardCheck },
    notes,
    exams,
    messages,
  ],
  STUDENT: [
    dashboard,
    sessions,
    { to: "/tests", label: "Tests", icon: ClipboardCheck },
    notes,
    exams,
    { to: "/performance/me", label: "My progress", icon: BarChart3 },
    fees,
    messages,
  ],
};
