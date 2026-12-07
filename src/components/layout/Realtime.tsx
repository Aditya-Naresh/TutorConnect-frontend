import { useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { useNotifications } from "@/lib/queries";
import type { AppNotification } from "@/lib/types";
import { useSocket } from "@/lib/useSocket";

interface RealtimeState {
  unreadNotifications: number;
  unreadChats: number;
}

const RealtimeContext = createContext<RealtimeState>({ unreadNotifications: 0, unreadChats: 0 });

export const useRealtime = () => useContext(RealtimeContext);

// Which cached queries a notification type makes stale.
const INVALIDATES: Record<string, string[]> = {
  SESSION: ["sessions", "dashboard"],
  UPDATE: ["sessions", "dashboard"],
  CANCELLATION: ["sessions", "dashboard"],
  TEST: ["tests", "dashboard", "performance"],
  NOTE: ["notes", "dashboard"],
  EXAM: ["exam-papers", "dashboard", "performance"],
  FEE: ["fees", "dashboard"],
};

/** Opens the notification + chat-unread sockets once for the whole signed-in app. */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [unreadChats, setUnreadChats] = useState(0);
  const unreadNotifications = useNotifications().data?.unread_count ?? 0;

  useSocket<{ type: string; notification?: AppNotification }>("/notifications/", {
    onMessage: (msg) => {
      if (msg.type === "notification" && msg.notification) {
        const n = msg.notification;
        qc.invalidateQueries({ queryKey: ["notifications"] });
        (INVALIDATES[n.type] ?? []).forEach((key) => qc.invalidateQueries({ queryKey: [key] }));
        toast(n.message, n.link ? { action: { label: "View", onClick: () => navigate(n.link!) } } : undefined);
      }
    },
  });

  useSocket<{ type: string; unread_conversations: number }>("/chat-notifications/", {
    onMessage: (msg) => {
      if (msg.type === "unread") {
        setUnreadChats(msg.unread_conversations);
        qc.invalidateQueries({ queryKey: ["chat", "contacts"] });
      }
    },
  });

  return <RealtimeContext.Provider value={{ unreadNotifications, unreadChats }}>{children}</RealtimeContext.Provider>;
}
