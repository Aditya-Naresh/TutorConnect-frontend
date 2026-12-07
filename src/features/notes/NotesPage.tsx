import { BookOpen, Download, ExternalLink, FileText, Link2, Pencil, Pin, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { SearchInput } from "@/components/ui/DataTable";
import { Avatar, Badge, Card, EmptyState, ErrorState, PageHeader, Spinner, Tabs } from "@/components/ui/Display";
import { Checkbox, FileInput, Input, Textarea } from "@/components/ui/Form";
import { Modal, useConfirm } from "@/components/ui/Modal";
import { errorMessage } from "@/lib/api";
import { fmtDateTime, fromNow } from "@/lib/format";
import { useMyStudents, useNoteMutations, useNotes, useUsers } from "@/lib/queries";
import type { ID, Note } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useMe } from "@/store/auth";

const MAX_FILE_MB = 20;

export function NotesPage() {
  const me = useMe();
  const [params, setParams] = useSearchParams();
  const { data, isLoading, error, refetch } = useNotes();
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState("ALL");
  const canWrite = me.role === "TUTOR" || me.role === "ADMIN" || me.role === "COORDINATOR";

  const openId = params.get("open") ? Number(params.get("open")) : null;
  const creating = params.get("new") === "1";
  const [editing, setEditing] = useState<Note | null>(null);

  const setParam = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next, { replace: true });
  };

  const subjects = useMemo(() => [...new Set((data ?? []).map((n) => n.subject).filter(Boolean))].sort(), [data]);
  const notes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data ?? [])
      .filter((n) => (subject === "ALL" || n.subject === subject) && (!q || n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q)))
      .sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned) || b.created_at.localeCompare(a.created_at));
  }, [data, search, subject]);
  const opened = data?.find((n) => n.id === openId) ?? null;

  return (
    <>
      <PageHeader
        title="Notes"
        description={me.role === "STUDENT" ? "Study material shared by your tutors" : "Share study material with students"}
        actions={canWrite && <Button icon={<Plus className="size-4" />} onClick={() => setParam({ new: "1" })}>Share notes</Button>}
      />
      <div className="mb-4 space-y-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Search notes" className="sm:max-w-xs" />
        {subjects.length > 1 && (
          <Tabs value={subject} onChange={setSubject} tabs={[{ value: "ALL", label: "All subjects" }, ...subjects.map((s) => ({ value: s, label: s }))]} />
        )}
      </div>
      {isLoading ? (
        <Spinner />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !notes.length ? (
        <Card>
          <EmptyState icon={BookOpen} title={data?.length ? "No notes match" : "No notes yet"} description={canWrite && !data?.length ? "Share worksheets, summaries or links with your students." : undefined} />
        </Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {notes.map((n) => (
            <li key={n.id}>
              <button onClick={() => setParam({ open: String(n.id) })} className="block h-full w-full text-left">
                <Card className={cn("flex h-full flex-col p-4 transition hover:shadow-md hover:ring-brand-200", n.is_pinned && "ring-amber-200")}>
                  <div className="flex items-start gap-2">
                    <p className="line-clamp-2 flex-1 font-semibold text-slate-900">{n.title}</p>
                    {n.is_pinned && <Pin className="size-4 shrink-0 fill-amber-400 text-amber-500" aria-label="Pinned" />}
                  </div>
                  {n.body && <p className="mt-1 line-clamp-3 text-sm text-slate-600">{n.body}</p>}
                  <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3">
                    {n.subject && <Badge tone="brand">{n.subject}</Badge>}
                    {n.file && (
                      <Badge>
                        <FileText className="size-3" /> File
                      </Badge>
                    )}
                    {n.link && (
                      <Badge>
                        <Link2 className="size-3" /> Link
                      </Badge>
                    )}
                    <span className="ml-auto text-xs text-slate-500">
                      {me.role === "STUDENT" ? n.author.full_name : `${n.students.length} student${n.students.length === 1 ? "" : "s"}`} · {fromNow(n.created_at)}
                    </span>
                  </div>
                </Card>
              </button>
            </li>
          ))}
        </ul>
      )}

      <NoteViewer
        note={opened}
        onClose={() => setParam({ open: null })}
        onEdit={(n) => {
          setParam({ open: null });
          setEditing(n);
        }}
      />
      {canWrite && (
        <NoteFormModal
          open={creating || !!editing}
          note={editing}
          defaultSession={params.get("session") ? Number(params.get("session")) : undefined}
          defaultStudent={params.get("student") ? Number(params.get("student")) : undefined}
          onClose={() => {
            setEditing(null);
            setParam({ new: null, session: null, student: null });
          }}
        />
      )}
    </>
  );
}

function NoteViewer({ note, onClose, onEdit }: { note: Note | null; onClose: () => void; onEdit: (n: Note) => void }) {
  const me = useMe();
  const { remove, update } = useNoteMutations();
  const [confirm, dialog] = useConfirm();
  if (!note) return dialog;
  const canEdit = me.id === note.author.id || me.role === "ADMIN";
  const isImage = note.file_name && /\.(png|jpe?g|gif|webp)$/i.test(note.file_name);

  return (
    <>
      <Modal
        open
        onClose={onClose}
        size="lg"
        title={note.title}
        description={`${note.subject ? `${note.subject} · ` : ""}${note.author.full_name} · ${fmtDateTime(note.created_at)}`}
        footer={
          canEdit && (
            <>
              <Button
                variant="ghost"
                className="text-rose-600 hover:bg-rose-50 sm:mr-auto"
                icon={<Trash2 className="size-4" />}
                onClick={() =>
                  confirm({
                    title: "Delete this note?",
                    confirmLabel: "Delete",
                    danger: true,
                    onConfirm: async () => {
                      await remove.mutateAsync(note.id);
                      onClose();
                    },
                  })
                }
              >
                Delete
              </Button>
              <Button variant="secondary" icon={<Pin className="size-4" />} loading={update.isPending} onClick={() => update.mutate({ id: note.id, is_pinned: !note.is_pinned })}>
                {note.is_pinned ? "Unpin" : "Pin"}
              </Button>
              <Button icon={<Pencil className="size-4" />} onClick={() => onEdit(note)}>
                Edit
              </Button>
            </>
          )
        }
      >
        <div className="space-y-4">
          {note.body && <p className="text-sm whitespace-pre-line text-slate-700">{note.body}</p>}
          {note.link && (
            <a href={note.link} target="_blank" rel="noreferrer noopener" className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50">
              <ExternalLink className="size-4 shrink-0" />
              <span className="truncate">{note.link}</span>
            </a>
          )}
          {note.file && (
            <div className="space-y-2">
              {isImage && <img src={note.file} alt={note.file_name ?? ""} className="max-h-96 w-full rounded-lg object-contain ring-1 ring-slate-200" />}
              <a href={note.file} target="_blank" rel="noreferrer noopener" className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50">
                <Download className="size-4 shrink-0" />
                <span className="truncate">{note.file_name ?? "Download file"}</span>
              </a>
            </div>
          )}
          {me.role !== "STUDENT" && (
            <div>
              <p className="mb-2 text-xs font-medium tracking-wide text-slate-500 uppercase">Shared with</p>
              <div className="flex flex-wrap gap-2">
                {note.students.map((s) => (
                  <span key={s.id} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 py-0.5 pr-2.5 pl-0.5 text-xs">
                    <Avatar name={s.full_name} src={s.profile_pic} size="sm" className="size-5 text-[9px]" />
                    {s.full_name}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </Modal>
      {dialog}
    </>
  );
}

function NoteFormModal({ open, note, onClose, defaultSession, defaultStudent }: { open: boolean; note: Note | null; onClose: () => void; defaultSession?: ID; defaultStudent?: ID }) {
  const me = useMe();
  const isTutor = me.role === "TUTOR";
  const { data: myStudents } = useMyStudents(open && isTutor);
  const { data: allStudents } = useUsers({ role: "STUDENT", blocked: false, page_size: 200 }, open && !isTutor);
  const students = isTutor ? (myStudents ?? []).map((s) => ({ id: s.id, name: s.full_name })) : (allStudents?.items ?? []).map((s) => ({ id: s.id, name: s.full_name }));
  const { create, update } = useNoteMutations();

  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [link, setLink] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [removeFile, setRemoveFile] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [everyone, setEveryone] = useState(false);
  const [selected, setSelected] = useState<ID[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setTitle(note?.title ?? "");
    setSubject(note?.subject ?? "");
    setBody(note?.body ?? "");
    setLink(note?.link ?? "");
    setFile(null);
    setRemoveFile(false);
    setPinned(note?.is_pinned ?? false);
    setEveryone(false);
    setSelected(note ? note.students.map((s) => s.id) : defaultStudent ? [defaultStudent] : []);
    setErrors({});
  }, [open, note, defaultStudent]);

  const save = async () => {
    const e: Record<string, string> = {};
    if (!title.trim()) e.title = "Give the note a title";
    if (!body.trim() && !link.trim() && !file && !(note?.file && !removeFile)) e.body = "Add some text, a link or a file";
    if (link && !/^https?:\/\//i.test(link)) e.link = "Links must start with http:// or https://";
    if (file && file.size > MAX_FILE_MB * 1024 * 1024) e.file = `Files must be under ${MAX_FILE_MB} MB`;
    if (!everyone && !selected.length) e.students = "Choose at least one student";
    setErrors(e);
    if (Object.keys(e).length) return;
    try {
      if (note) {
        await update.mutateAsync({ id: note.id, title, subject, body, link, is_pinned: pinned, student_ids: everyone ? students.map((s) => s.id) : selected, file, remove_file: removeFile || undefined });
        toast.success("Note updated");
      } else {
        await create.mutateAsync({ title, subject, body, link, is_pinned: pinned, file, session: defaultSession ?? null, all_students: everyone, student_ids: everyone ? [] : selected });
        toast.success("Note shared");
      }
      onClose();
    } catch (err) {
      setErrors({ form: errorMessage(err) });
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={note ? "Edit note" : "Share notes"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={create.isPending || update.isPending} onClick={save}>
            {note ? "Save" : "Share"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {errors.form && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{errors.form}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Title" required value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} />
          <Input label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
        </div>
        <Textarea label="Notes" rows={5} value={body} onChange={(e) => setBody(e.target.value)} error={errors.body} placeholder="Summary, homework, key formulas…" />
        <Input label="Link" type="url" placeholder="https://" value={link} onChange={(e) => setLink(e.target.value)} error={errors.link} />
        <FileInput label="Attachment" file={file} onChange={setFile} error={errors.file} hint={`PDF, image or document · up to ${MAX_FILE_MB} MB`} />
        {note?.file && !file && (
          <Checkbox label={`Remove current file (${note.file_name})`} checked={removeFile} onChange={(e) => setRemoveFile(e.target.checked)} />
        )}
        <div className="space-y-2">
          <p className="text-sm font-medium text-slate-700">Share with</p>
          {!note && <Checkbox label={isTutor ? "All my students" : "All students"} checked={everyone} onChange={(e) => setEveryone(e.target.checked)} />}
          {!everyone && (
            <div className="flex max-h-48 flex-wrap gap-2 overflow-y-auto rounded-lg p-2 ring-1 ring-slate-200">
              {students.length === 0 && <p className="p-1 text-sm text-slate-500">No students available.</p>}
              {students.map((s) => {
                const on = selected.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelected((sel) => (on ? sel.filter((x) => x !== s.id) : [...sel, s.id]))}
                    className={cn("rounded-full px-3 py-1 text-sm ring-1 transition ring-inset", on ? "bg-brand-600 text-white ring-brand-600" : "text-slate-700 ring-slate-300 hover:bg-slate-50")}
                    aria-pressed={on}
                  >
                    {s.name}
                  </button>
                );
              })}
            </div>
          )}
          {errors.students && <p className="text-sm text-rose-600">{errors.students}</p>}
        </div>
        <Checkbox label="Pin to the top" description="Pinned notes stay first on students' dashboards." checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
      </div>
    </Modal>
  );
}
