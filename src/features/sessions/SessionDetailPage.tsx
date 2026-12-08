import { ArrowLeft, BookOpen, CalendarClock, CheckCircle2, ClipboardCheck, MessageSquare, Pencil, Play, Plus, Trash2, Video, XCircle } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { Button, LinkButton } from "@/components/ui/Button";
import { Badge, Card, CardBody, CardHeader, DescriptionList, EmptyState, ErrorState, SessionStatusBadge, Spinner } from "@/components/ui/Display";
import { Textarea } from "@/components/ui/Form";
import { Modal, useConfirm } from "@/components/ui/Modal";
import { ScorePill } from "@/features/dashboard/DashboardPage";
import { dayjs, fmtDateTime, fmtTime, fromNow } from "@/lib/format";
import { useNotes, useSession, useSessionMutations, useTests } from "@/lib/queries";
import { useMe } from "@/store/auth";
import { SessionFormModal } from "./SessionFormModal";

export function SessionDetailPage() {
  const { id } = useParams();
  const sessionId = Number(id);
  const me = useMe();
  const navigate = useNavigate();
  const { data: s, isLoading, error, refetch } = useSession(sessionId);
  const { data: tests } = useTests({ session: sessionId });
  const { data: notes } = useNotes({ session: sessionId });
  const m = useSessionMutations();
  const [confirm, confirmDialog] = useConfirm();
  const [editing, setEditing] = useState(false);
  const [dialog, setDialog] = useState<"complete" | "cancel" | "summary" | null>(null);
  const [text, setText] = useState("");

  if (isLoading) return <Spinner />;
  if (error || !s) return <ErrorState error={error} onRetry={refetch} />;

  const isTutor = me.role === "TUTOR" && me.id === s.tutor;
  const isStudent = me.role === "STUDENT" && me.id === s.student;
  const active = s.status === "SCHEDULED" || s.status === "ONGOING";
  const canCancel = active && (isTutor || isStudent || me.role === "ADMIN" || me.role === "COORDINATOR");
  const startsIn = dayjs(s.start_time).diff(dayjs(), "minute");

  const openDialog = (kind: "complete" | "cancel" | "summary") => {
    setText(kind === "cancel" ? "" : s.summary);
    setDialog(kind);
  };

  return (
    <div className="space-y-5">
      <Link to="/sessions" className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4" /> Sessions
      </Link>

      <Card>
        <CardBody className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{s.topic || s.subject_name || "Tuition session"}</h1>
                <SessionStatusBadge status={s.status} />
              </div>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                <CalendarClock className="size-4" />
                {fmtDateTime(s.start_time)} – {fmtTime(s.end_time)} · {s.duration_minutes} min
                {s.status === "SCHEDULED" && startsIn > 0 && <span className="text-brand-600">· {fromNow(s.start_time)}</span>}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {isTutor && s.status === "SCHEDULED" && (
                <Button
                  variant="success"
                  icon={<Play className="size-4" />}
                  loading={m.start.isPending}
                  onClick={async () => {
                    await m.start.mutateAsync(s.id);
                    navigate(`/sessions/${s.id}/room`);
                  }}
                >
                  Start session
                </Button>
              )}
              {s.status === "ONGOING" && (isTutor || isStudent) && (
                <LinkButton to={`/sessions/${s.id}/room`} variant="success" icon={<Video className="size-4" />}>
                  Join room
                </LinkButton>
              )}
              {isStudent && s.status === "SCHEDULED" && (
                <Badge tone="brand" className="h-10 px-3 text-sm">
                  The room opens when your tutor starts the session
                </Badge>
              )}
              {isTutor && active && (
                <Button variant="secondary" icon={<CheckCircle2 className="size-4" />} onClick={() => openDialog("complete")}>
                  Mark complete
                </Button>
              )}
            </div>
          </div>

          <DescriptionList
            items={[
              { label: "Tutor", value: s.tutor_name },
              { label: "Student", value: s.student_name },
              { label: "Subject", value: s.subject_name },
              ...(s.status === "CANCELLED" ? [{ label: "Cancellation reason", value: s.cancel_reason || "No reason given" }] : []),
            ]}
          />

          {(isTutor || isStudent || me.role === "ADMIN" || me.role === "COORDINATOR") && (
            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
              <LinkButton to={`/chat/${isTutor ? s.student : s.tutor}`} variant="ghost" size="sm" icon={<MessageSquare className="size-4" />}>
                Message {isTutor ? "student" : "tutor"}
              </LinkButton>
              {isTutor && s.status === "SCHEDULED" && (
                <Button variant="ghost" size="sm" icon={<Pencil className="size-4" />} onClick={() => setEditing(true)}>
                  Reschedule
                </Button>
              )}
              {canCancel && (
                <Button variant="ghost" size="sm" className="text-rose-600 hover:bg-rose-50" icon={<XCircle className="size-4" />} onClick={() => openDialog("cancel")}>
                  Cancel session
                </Button>
              )}
              {isTutor && s.status === "SCHEDULED" && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-rose-600 hover:bg-rose-50"
                  icon={<Trash2 className="size-4" />}
                  onClick={() =>
                    confirm({
                      title: "Delete this session?",
                      message: "Use this for sessions created by mistake. To keep a record, cancel instead.",
                      confirmLabel: "Delete",
                      danger: true,
                      onConfirm: async () => {
                        await m.remove.mutateAsync(s.id);
                        toast.success("Session deleted");
                        navigate("/sessions");
                      },
                    })
                  }
                >
                  Delete
                </Button>
              )}
            </div>
          )}
        </CardBody>
      </Card>

      {(s.status === "COMPLETED" || s.summary) && (
        <Card>
          <CardHeader
            title="Session summary"
            action={
              isTutor && (
                <Button variant="ghost" size="sm" icon={<Pencil className="size-4" />} onClick={() => openDialog("summary")}>
                  Edit
                </Button>
              )
            }
          />
          <CardBody>
            <p className="text-sm whitespace-pre-line text-slate-700">{s.summary || "No summary yet."}</p>
          </CardBody>
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Tests"
            description="Check understanding of this session's topic"
            action={isTutor && <LinkButton to={`/tests/new?session=${s.id}`} size="sm" icon={<Plus className="size-4" />}>Create test</LinkButton>}
          />
          {!tests?.length ? (
            <EmptyState
              icon={ClipboardCheck}
              title="No tests yet"
              description={isTutor && s.status === "COMPLETED" ? "Add a short test so you can see how well the topic landed." : undefined}
              className="py-8"
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {tests.map((t) => (
                <li key={t.id}>
                  <Link to={`/tests/${t.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50 sm:px-5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{t.title}</p>
                      <p className="text-sm text-slate-500">
                        {t.question_count} questions{!t.is_published && " · Draft"}
                      </p>
                    </div>
                    {t.attempt?.submitted_at ? <ScorePill pct={t.attempt.percentage} /> : <Badge tone="amber">{t.is_published ? "Not taken" : "Draft"}</Badge>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <CardHeader
            title="Notes"
            action={isTutor && <LinkButton to={`/notes?new=1&session=${s.id}&student=${s.student}`} size="sm" variant="secondary" icon={<Plus className="size-4" />}>Share notes</LinkButton>}
          />
          {!notes?.length ? (
            <EmptyState icon={BookOpen} title="No notes shared" className="py-8" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {notes.map((n) => (
                <li key={n.id}>
                  <Link to={`/notes?open=${n.id}`} className="block px-4 py-3 hover:bg-slate-50 sm:px-5">
                    <p className="truncate font-medium">{n.title}</p>
                    <p className="text-sm text-slate-500">{n.file_name ?? (n.link ? "Link" : "Text note")}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {isTutor && <SessionFormModal open={editing} onClose={() => setEditing(false)} session={s} />}

      <Modal
        open={!!dialog}
        onClose={() => setDialog(null)}
        title={dialog === "cancel" ? "Cancel this session?" : dialog === "complete" ? "Mark session complete" : "Session summary"}
        description={dialog === "cancel" ? "The other participant will be notified." : dialog === "complete" ? "Add a short summary of what was covered (optional)." : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog(null)}>
              Back
            </Button>
            <Button
              variant={dialog === "cancel" ? "danger" : "primary"}
              loading={m.cancel.isPending || m.complete.isPending || m.update.isPending}
              onClick={async () => {
                if (dialog === "cancel") await m.cancel.mutateAsync({ id: s.id, reason: text });
                else if (dialog === "complete") {
                  await m.complete.mutateAsync({ id: s.id, summary: text });
                  toast.success("Session completed. Add a quick test to check understanding.", {
                    action: { label: "Create test", onClick: () => navigate(`/tests/new?session=${s.id}`) },
                  });
                } else await m.update.mutateAsync({ id: s.id, summary: text });
                setDialog(null);
              }}
            >
              {dialog === "cancel" ? "Cancel session" : dialog === "complete" ? "Complete" : "Save"}
            </Button>
          </>
        }
      >
        <Textarea
          label={dialog === "cancel" ? "Reason" : "Summary"}
          rows={dialog === "cancel" ? 3 : 5}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={dialog === "cancel" ? 300 : undefined}
          placeholder={dialog === "cancel" ? "Let them know why (optional)" : "Topics covered, homework, things to revisit…"}
        />
      </Modal>
      {confirmDialog}
    </div>
  );
}
