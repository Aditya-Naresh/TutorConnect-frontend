import { CheckCircle2, Download, FileText, Trash2, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Badge, Card, DescriptionList, EmptyState, ErrorState, PageHeader, Spinner, Tabs } from "@/components/ui/Display";
import { FileInput, Input, Select, Textarea } from "@/components/ui/Form";
import { Modal, useConfirm } from "@/components/ui/Modal";
import { ScorePill } from "@/features/dashboard/DashboardPage";
import { errorMessage, toApiError } from "@/lib/api";
import { dayjs, fmtDate, fmtDateTime } from "@/lib/format";
import { useExamMutations, useExamPapers, useMyStudents, useUsers } from "@/lib/queries";
import type { ExamPaper } from "@/lib/types";
import { useMe } from "@/store/auth";

const MAX_MB = 15;
const marks = (v: string) => `${Number(v)}`;

export function ExamPapersPage() {
  const me = useMe();
  const [params, setParams] = useSearchParams();
  const isStudent = me.role === "STUDENT";
  const canReview = me.role === "TUTOR" || me.role === "COORDINATOR" || me.role === "ADMIN";
  const [status, setStatus] = useState<"ALL" | "SUBMITTED" | "REVIEWED">(canReview ? "SUBMITTED" : "ALL");
  const studentFilter = params.get("student") ? Number(params.get("student")) : undefined;
  const { data, isLoading, error, refetch } = useExamPapers({ status: status === "ALL" ? undefined : status, student: studentFilter });
  const [selected, setSelected] = useState<ExamPaper | null>(null);
  const uploading = params.get("upload") === "1";
  const setUploading = (open: boolean) => {
    const next = new URLSearchParams(params);
    if (open) next.set("upload", "1");
    else next.delete("upload");
    setParams(next, { replace: true });
  };

  const columns: Column<ExamPaper>[] = [
    {
      key: "exam",
      header: "Exam",
      cell: (p) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-slate-900">{p.exam_name}</p>
          <p className="truncate text-xs text-slate-500">
            {p.subject} · {fmtDate(p.exam_date)}
          </p>
        </div>
      ),
    },
    ...(!isStudent ? [{ key: "student", header: "Student", cell: (p: ExamPaper) => p.student.full_name }] : []),
    { key: "marks", header: "Marks", cell: (p) => `${marks(p.marks_obtained)} / ${marks(p.max_marks)}`, hideBelow: "md" },
    { key: "pct", header: "Score", cell: (p) => <ScorePill pct={p.percentage} /> },
    {
      key: "status",
      header: "Status",
      cell: (p) => (p.status === "REVIEWED" ? <Badge tone="green">Reviewed</Badge> : <Badge tone="amber">Awaiting review</Badge>),
      hideBelow: "md",
    },
    { key: "uploaded", header: "Uploaded", cell: (p) => dayjs(p.created_at).format("D MMM"), hideBelow: "lg" },
  ];

  return (
    <>
      <PageHeader
        title="Exam papers"
        description={isStudent ? "Upload your school exam papers so your tutors can track your progress" : "School exam results uploaded by students, reviewed by tutors"}
        actions={
          <Button icon={<Upload className="size-4" />} onClick={() => setUploading(true)}>
            Upload paper
          </Button>
        }
      />
      <Tabs
        className="mb-4"
        value={status}
        onChange={setStatus}
        tabs={[
          ...(canReview ? [{ value: "SUBMITTED" as const, label: "To review" }] : []),
          { value: "ALL", label: "All" },
          ...(!canReview ? [{ value: "SUBMITTED" as const, label: "Awaiting review" }] : []),
          { value: "REVIEWED", label: "Reviewed" },
        ]}
      />
      <Card>
        {isLoading ? (
          <Spinner />
        ) : error ? (
          <div className="p-4">
            <ErrorState error={error} onRetry={refetch} />
          </div>
        ) : (
          <DataTable
            rows={data ?? []}
            columns={columns}
            rowKey={(p) => p.id}
            onRowClick={setSelected}
            empty={
              <EmptyState
                icon={FileText}
                title={status === "SUBMITTED" && canReview ? "Nothing to review" : "No exam papers yet"}
                description={isStudent ? "Upload a photo or PDF of your marked paper along with your marks." : undefined}
              />
            }
            mobileCard={(p) => (
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{p.exam_name}</p>
                  <p className="truncate text-sm text-slate-500">
                    {!isStudent && `${p.student.full_name} · `}
                    {p.subject} · {p.status === "REVIEWED" ? "Reviewed" : "Awaiting review"}
                  </p>
                </div>
                <ScorePill pct={p.percentage} />
              </div>
            )}
          />
        )}
      </Card>
      <UploadModal open={uploading} onClose={() => setUploading(false)} />
      <PaperModal paper={selected} onClose={() => setSelected(null)} canReview={canReview} />
    </>
  );
}

function UploadModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const me = useMe();
  const isStudent = me.role === "STUDENT";
  const { data: myStudents } = useMyStudents(open && me.role === "TUTOR");
  const { data: allStudents } = useUsers({ role: "STUDENT", page_size: 200 }, open && (me.role === "ADMIN" || me.role === "COORDINATOR"));
  const students = me.role === "TUTOR" ? (myStudents ?? []).map((s) => ({ value: s.id, label: s.full_name })) : (allStudents?.items ?? []).map((s) => ({ value: s.id, label: s.full_name }));
  const { upload } = useExamMutations();
  const empty = { student: "", subject: "", exam_name: "", exam_date: dayjs().format("YYYY-MM-DD"), marks_obtained: "", max_marks: "100" };
  const [v, setV] = useState(empty);
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (open) {
      setV(empty);
      setFile(null);
      setErrors({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const set = (key: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV((s) => ({ ...s, [key]: e.target.value }));

  const submit = async () => {
    const e: Record<string, string> = {};
    if (!isStudent && !v.student) e.student = "Choose a student";
    if (!v.subject.trim()) e.subject = "Required";
    if (!v.exam_name.trim()) e.exam_name = "Required";
    if (!v.exam_date) e.exam_date = "Required";
    else if (dayjs(v.exam_date).isAfter(dayjs(), "day")) e.exam_date = "Can't be in the future";
    const got = Number(v.marks_obtained);
    const max = Number(v.max_marks);
    if (v.marks_obtained === "" || Number.isNaN(got) || got < 0) e.marks_obtained = "Enter your marks";
    if (!max || max <= 0) e.max_marks = "Enter the total";
    if (!e.marks_obtained && !e.max_marks && got > max) e.marks_obtained = "Can't exceed the total";
    if (!file) e.file = "Attach a photo or PDF of the paper";
    else if (file.size > MAX_MB * 1024 * 1024) e.file = `Must be under ${MAX_MB} MB`;
    setErrors(e);
    if (Object.keys(e).length || !file) return;
    try {
      await upload.mutateAsync({ ...v, student: isStudent ? undefined : Number(v.student), file });
      toast.success(isStudent ? "Uploaded. Your tutor will review it." : "Paper uploaded");
      onClose();
    } catch (err) {
      const apiErr = toApiError(err);
      setErrors({ ...Object.fromEntries(Object.entries(apiErr.fieldErrors).map(([k, m]) => [k, m.join(" ")])), form: Object.keys(apiErr.fieldErrors).length ? "" : apiErr.message });
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Upload exam paper"
      description="Marks count towards the performance category once uploaded."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={upload.isPending} onClick={submit} icon={<Upload className="size-4" />}>
            Upload
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {errors.form && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 sm:col-span-2">{errors.form}</p>}
        {!isStudent && (
          <Select label="Student" required containerClassName="sm:col-span-2" placeholder="Choose a student" options={students} value={v.student} onChange={set("student")} error={errors.student} />
        )}
        <Input label="Subject" required value={v.subject} onChange={set("subject")} error={errors.subject} placeholder="Maths" />
        <Input label="Exam" required value={v.exam_name} onChange={set("exam_name")} error={errors.exam_name} placeholder="Mid-term" />
        <Input label="Exam date" type="date" required max={dayjs().format("YYYY-MM-DD")} value={v.exam_date} onChange={set("exam_date")} error={errors.exam_date} containerClassName="sm:col-span-2" />
        <Input label="Marks obtained" required inputMode="decimal" value={v.marks_obtained} onChange={set("marks_obtained")} error={errors.marks_obtained} />
        <Input label="Out of" required inputMode="decimal" value={v.max_marks} onChange={set("max_marks")} error={errors.max_marks} />
        <div className="sm:col-span-2">
          <FileInput label="Paper" required accept="image/*,application/pdf" file={file} onChange={setFile} error={errors.file} hint={`Photo or PDF · up to ${MAX_MB} MB`} />
        </div>
      </div>
    </Modal>
  );
}

function PaperModal({ paper, onClose, canReview }: { paper: ExamPaper | null; onClose: () => void; canReview: boolean }) {
  const me = useMe();
  const { review, remove } = useExamMutations();
  const [confirm, dialog] = useConfirm();
  const [got, setGot] = useState("");
  const [max, setMax] = useState("");
  const [remarks, setRemarks] = useState("");
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (paper) {
      setGot(marks(paper.marks_obtained));
      setMax(marks(paper.max_marks));
      setRemarks(paper.remarks);
      setErr(null);
    }
  }, [paper]);

  if (!paper) return dialog;
  const isImage = paper.file && /\.(png|jpe?g|gif|webp|heic)(\?|$)/i.test(paper.file);
  const canDelete = me.role === "ADMIN" || (paper.uploaded_by?.id === me.id && paper.status === "SUBMITTED");

  return (
    <>
      <Modal
        open
        onClose={onClose}
        size="lg"
        title={`${paper.exam_name} · ${paper.subject}`}
        description={`${paper.student.full_name} · ${fmtDate(paper.exam_date)}`}
        footer={
          <>
            {canDelete && (
              <Button
                variant="ghost"
                className="text-rose-600 hover:bg-rose-50 sm:mr-auto"
                icon={<Trash2 className="size-4" />}
                onClick={() =>
                  confirm({
                    title: "Delete this exam paper?",
                    confirmLabel: "Delete",
                    danger: true,
                    onConfirm: async () => {
                      await remove.mutateAsync(paper.id);
                      onClose();
                    },
                  })
                }
              >
                Delete
              </Button>
            )}
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
            {canReview && (
              <Button
                icon={<CheckCircle2 className="size-4" />}
                loading={review.isPending}
                onClick={async () => {
                  if (Number(got) > Number(max) || Number(max) <= 0 || got === "") {
                    setErr("Check the marks: obtained must be between 0 and the total.");
                    return;
                  }
                  try {
                    await review.mutateAsync({ id: paper.id, marks_obtained: got, max_marks: max, remarks });
                    toast.success("Review saved. The student has been notified.");
                    onClose();
                  } catch (e) {
                    setErr(errorMessage(e));
                  }
                }}
              >
                {paper.status === "REVIEWED" ? "Update review" : "Mark reviewed"}
              </Button>
            )}
          </>
        }
      >
        <div className="space-y-5">
          {paper.file && (
            <div className="space-y-2">
              {isImage && <img src={paper.file} alt="Exam paper" className="max-h-[50vh] w-full rounded-lg bg-slate-50 object-contain ring-1 ring-slate-200" />}
              <a href={paper.file} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-2 text-sm font-medium text-brand-600 hover:text-brand-700">
                <Download className="size-4" /> Open paper
              </a>
            </div>
          )}
          <DescriptionList
            items={[
              { label: "Marks", value: `${marks(paper.marks_obtained)} / ${marks(paper.max_marks)} (${paper.percentage ?? "—"}%)` },
              { label: "Uploaded by", value: `${paper.uploaded_by?.full_name ?? "—"} · ${fmtDateTime(paper.created_at)}` },
              ...(paper.status === "REVIEWED"
                ? [
                    { label: "Reviewed by", value: `${paper.reviewed_by?.full_name ?? "—"} · ${fmtDateTime(paper.reviewed_at)}` },
                    { label: "Remarks", value: paper.remarks && <span className="whitespace-pre-line">{paper.remarks}</span> },
                  ]
                : [{ label: "Status", value: <Badge tone="amber">Awaiting review</Badge> }]),
            ]}
          />
          {canReview && (
            <div className="space-y-3 rounded-xl bg-slate-50 p-4">
              <p className="text-sm font-semibold">Review</p>
              {err && <p className="text-sm text-rose-600">{err}</p>}
              <div className="grid grid-cols-2 gap-3">
                <Input label="Marks obtained" inputMode="decimal" value={got} onChange={(e) => setGot(e.target.value)} />
                <Input label="Out of" inputMode="decimal" value={max} onChange={(e) => setMax(e.target.value)} />
              </div>
              <Textarea label="Remarks for the student" rows={3} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Strengths, mistakes to work on…" />
            </div>
          )}
        </div>
      </Modal>
      {dialog}
    </>
  );
}
