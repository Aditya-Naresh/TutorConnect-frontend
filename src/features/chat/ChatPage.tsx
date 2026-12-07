import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, FileText, MessageSquare, Paperclip, Send, X } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { SearchInput } from "@/components/ui/DataTable";
import { Avatar, Badge, EmptyState, Spinner } from "@/components/ui/Display";
import { dayjs, fmtTime, ROLE_LABEL } from "@/lib/format";
import { useChatContacts, useChatHistory, useSendAttachment, useUser } from "@/lib/queries";
import type { ChatContact, ChatMessage, ID } from "@/lib/types";
import { useSocket } from "@/lib/useSocket";
import { cn } from "@/lib/utils";
import { useMe } from "@/store/auth";

const MAX_ATTACHMENT_MB = 10;

export function ChatPage() {
  const { userId } = useParams();
  const partnerId = userId ? Number(userId) : undefined;
  const [search, setSearch] = useState("");
  const { data: contacts, isLoading } = useChatContacts(search || undefined);
  const me = useMe();
  const listed = contacts?.find((c) => c.user.id === partnerId);
  // Staff can open a chat from a user's page before any conversation exists.
  const isManager = me.role === "ADMIN" || me.role === "COORDINATOR" || me.role === "SALES";
  const { data: fallback } = useUser(!listed && isManager && contacts ? partnerId : undefined);
  const partner: ChatContact | undefined =
    listed ?? (fallback ? { user: { id: fallback.id, full_name: fallback.full_name, email: fallback.email, role: fallback.role, profile_pic: fallback.profile_pic }, room_id: null, unseen_count: 0, last_message_at: null } : undefined);

  return (
    <div className="-mx-3 -my-5 flex h-[calc(100dvh-4rem)] overflow-hidden bg-white sm:mx-0 sm:my-0 sm:h-[calc(100dvh-8rem)] sm:rounded-xl sm:shadow-sm sm:ring-1 sm:ring-slate-200">
      <aside className={cn("flex w-full flex-col border-r border-slate-200 md:w-80 md:shrink-0", partnerId && "hidden md:flex")}>
        <div className="space-y-3 border-b border-slate-100 p-3">
          <h1 className="px-1 text-lg font-semibold">Messages</h1>
          <SearchInput value={search} onChange={setSearch} placeholder="Search people" />
        </div>
        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <Spinner />
          ) : !contacts?.length ? (
            <EmptyState icon={MessageSquare} title={search ? "No one found" : "No contacts yet"} description={search ? undefined : "Search by name or email to start a conversation."} className="py-8" />
          ) : (
            <ul>
              {contacts.map((c) => (
                <ContactRow key={c.user.id} c={c} active={c.user.id === partnerId} />
              ))}
            </ul>
          )}
        </div>
      </aside>
      <section className={cn("min-w-0 flex-1 flex-col", partnerId ? "flex" : "hidden md:flex")}>
        {partnerId ? (
          <Conversation key={partnerId} partnerId={partnerId} contact={partner} />
        ) : (
          <div className="flex flex-1 items-center justify-center">
            <EmptyState icon={MessageSquare} title="Select a conversation" description="Choose someone on the left to start chatting." />
          </div>
        )}
      </section>
    </div>
  );
}

function ContactRow({ c, active }: { c: ChatContact; active: boolean }) {
  return (
    <li>
      <Link to={`/chat/${c.user.id}`} className={cn("flex items-center gap-3 px-3 py-2.5 hover:bg-slate-50", active && "bg-brand-50 hover:bg-brand-50")}>
        <Avatar name={c.user.full_name} src={c.user.profile_pic} />
        <div className="min-w-0 flex-1">
          <p className={cn("truncate text-sm", c.unseen_count ? "font-semibold text-slate-900" : "font-medium text-slate-800")}>{c.user.full_name}</p>
          <p className="truncate text-xs text-slate-500">{ROLE_LABEL[c.user.role]}</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          {c.last_message_at && <span className="text-[11px] text-slate-400">{dayjs(c.last_message_at).isSame(dayjs(), "day") ? fmtTime(c.last_message_at) : dayjs(c.last_message_at).format("D MMM")}</span>}
          {c.unseen_count > 0 && <span className="min-w-5 rounded-full bg-brand-600 px-1.5 text-center text-[11px] font-semibold text-white">{c.unseen_count}</span>}
        </div>
      </Link>
    </li>
  );
}

function Conversation({ partnerId, contact }: { partnerId: ID; contact?: ChatContact }) {
  const me = useMe();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const historyKey = ["chat", "history", partnerId];
  const { data: messages, isLoading, error } = useChatHistory(partnerId);
  const sendAttachment = useSendAttachment();
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const append = (m: ChatMessage) =>
    qc.setQueryData<ChatMessage[]>(historyKey, (old = []) => (old.some((x) => x.id === m.id) ? old : [...old, m]));

  const { status, send } = useSocket<{ type: string; message: ChatMessage }>(`/chat/${partnerId}/`, {
    onOpen: (ws) => ws.send(JSON.stringify({ type: "seen" })),
    onMessage: (msg) => {
      if (msg.type !== "message") return;
      append(msg.message);
      if (msg.message.user !== me.id) send({ type: "seen" });
      qc.invalidateQueries({ queryKey: ["chat", "contacts"] });
    },
  });

  // Stick to the bottom as messages arrive.
  useLayoutEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages?.length]);

  useEffect(() => {
    if (error) toast.error("You can't message this person.");
  }, [error]);

  const submit = async () => {
    const content = text.trim();
    if (file) {
      if (file.size > MAX_ATTACHMENT_MB * 1024 * 1024) {
        toast.error(`Attachments must be under ${MAX_ATTACHMENT_MB} MB`);
        return;
      }
      const m = await sendAttachment.mutateAsync({ userId: partnerId, file, content });
      append(m);
      setFile(null);
      setText("");
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    if (!content) return;
    if (send({ message: content })) setText("");
    else toast.error("Not connected. Trying to reconnect…");
  };

  const grouped = useMemo(() => {
    const out: { day: string; items: ChatMessage[] }[] = [];
    for (const m of messages ?? []) {
      const day = dayjs(m.timestamp).format("YYYY-MM-DD");
      const last = out[out.length - 1];
      if (last?.day === day) last.items.push(m);
      else out.push({ day, items: [m] });
    }
    return out;
  }, [messages]);

  return (
    <>
      <header className="flex items-center gap-3 border-b border-slate-200 px-3 py-2.5">
        <button onClick={() => navigate("/chat")} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 md:hidden" aria-label="Back">
          <ArrowLeft className="size-5" />
        </button>
        <Avatar name={contact?.user.full_name} src={contact?.user.profile_pic} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{contact?.user.full_name ?? "Conversation"}</p>
          {contact && <p className="text-xs text-slate-500">{ROLE_LABEL[contact.user.role]}</p>}
        </div>
        {status !== "open" && <Badge tone="amber">{status === "connecting" ? "Connecting…" : "Offline"}</Badge>}
      </header>
      <div ref={listRef} className="flex-1 space-y-4 overflow-y-auto bg-slate-50 px-3 py-4 sm:px-5">
        {isLoading ? (
          <Spinner />
        ) : !messages?.length ? (
          <EmptyState title="No messages yet" description="Say hello 👋" />
        ) : (
          grouped.map((g) => (
            <div key={g.day} className="space-y-1.5">
              <p className="py-1 text-center text-xs text-slate-400">{dayjs(g.day).isSame(dayjs(), "day") ? "Today" : dayjs(g.day).format("ddd, D MMM YYYY")}</p>
              {g.items.map((m) => (
                <Bubble key={m.id} m={m} mine={m.user === me.id} />
              ))}
            </div>
          ))
        )}
      </div>
      <div className="safe-bottom border-t border-slate-200 bg-white p-2 sm:p-3">
        {file && (
          <div className="mb-2 flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-1.5 text-sm">
            <FileText className="size-4 shrink-0 text-slate-500" />
            <span className="min-w-0 flex-1 truncate">{file.name}</span>
            <button onClick={() => setFile(null)} aria-label="Remove attachment" className="text-slate-500 hover:text-slate-700">
              <X className="size-4" />
            </button>
          </div>
        )}
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <input ref={fileRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          <Button variant="ghost" size="icon" onClick={() => fileRef.current?.click()} aria-label="Attach file">
            <Paperclip className="size-5" />
          </Button>
          <textarea
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void submit();
              }
            }}
            placeholder="Type a message"
            className="max-h-32 min-h-10 flex-1 resize-none rounded-lg border-0 bg-slate-100 px-3 py-2 text-sm focus:bg-white focus:ring-2 focus:ring-brand-500"
          />
          <Button type="submit" size="icon" loading={sendAttachment.isPending} disabled={!text.trim() && !file} aria-label="Send">
            {!sendAttachment.isPending && <Send className="size-4" />}
          </Button>
        </form>
      </div>
    </>
  );
}

function Bubble({ m, mine }: { m: ChatMessage; mine: boolean }) {
  const isImage = m.attachment && /\.(png|jpe?g|gif|webp)(\?|$)/i.test(m.attachment);
  return (
    <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
      <div className={cn("max-w-[80%] rounded-2xl px-3 py-2 text-sm shadow-sm sm:max-w-md", mine ? "rounded-br-md bg-brand-600 text-white" : "rounded-bl-md bg-white text-slate-800 ring-1 ring-slate-200")}>
        {m.attachment &&
          (isImage ? (
            <a href={m.attachment} target="_blank" rel="noreferrer noopener">
              <img src={m.attachment} alt="Attachment" className="mb-1 max-h-60 rounded-lg" />
            </a>
          ) : (
            <a href={m.attachment} target="_blank" rel="noreferrer noopener" className={cn("mb-1 flex items-center gap-2 underline", mine ? "text-white" : "text-brand-700")}>
              <FileText className="size-4" /> Attachment
            </a>
          ))}
        {m.content && <p className="break-words whitespace-pre-wrap">{m.content}</p>}
        <p className={cn("mt-0.5 text-right text-[10px]", mine ? "text-brand-100" : "text-slate-400")}>
          {fmtTime(m.timestamp)}
          {mine && (m.seen ? " · Seen" : "")}
        </p>
      </div>
    </div>
  );
}
