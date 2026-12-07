import { AlertTriangle, BellRing, CalendarClock, CalendarSync, CheckCircle2, History, IndianRupee, Plus, Sparkles, Trash2, Wallet } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { DataTable, Pagination, SearchInput, type Column } from "@/components/ui/DataTable";
import { Badge, Card, DescriptionList, EmptyState, ErrorState, PageHeader, Spinner, StatCard, Tabs } from "@/components/ui/Display";
import { Input, Select, Textarea } from "@/components/ui/Form";
import { Modal, useConfirm } from "@/components/ui/Modal";
import { errorMessage } from "@/lib/api";
import { dayjs, fmtDate, fmtDateTime, fmtMoney, PAYMENT_MODE_LABEL } from "@/lib/format";
import { useFee, useFeeMutations, useFees, useFeeSummary, useUser, useUsers } from "@/lib/queries";
import { PAYMENT_MODES, type Fee, type FeeDetail, type PaymentMode } from "@/lib/types";
import { useMe } from "@/store/auth";

const PAGE_SIZE = 25;
type StatusTab = "OVERDUE" | "DUE_SOON" | "PENDING" | "PAID" | "WAIVED" | "ALL";

export function FeeStatusBadge({ fee }: { fee: Pick<Fee, "status" | "is_overdue" | "days_overdue" | "due_date"> }) {
  if (fee.status === "PAID") return <Badge tone="green">Paid</Badge>;
  if (fee.status === "WAIVED") return <Badge>Waived</Badge>;
  if (fee.is_overdue) return <Badge tone="red">{fee.days_overdue}d overdue</Badge>;
  const days = dayjs(fee.due_date).diff(dayjs().startOf("day"), "day");
  if (days <= 7) return <Badge tone="amber">{days === 0 ? "Due today" : `Due in ${days}d`}</Badge>;
  return <Badge tone="blue">Pending</Badge>;
}

export function FeesPage() {
  const me = useMe();
  return me.role === "STUDENT" ? <StudentFees /> : <ManageFees />;
}

// ---------------------------------------------------------------- student

function StudentFees() {
  const { data, isLoading, error, refetch } = useFees({ page_size: 200 });
  const fees = data?.items ?? [];
  const pending = fees.filter((f) => f.status === "PENDING");
  const outstanding = pending.reduce((s, f) => s + Number(f.amount), 0);
  const [selected, setSelected] = useState<number | null>(null);

  return (
    <>
      <PageHeader title="Fees" description="Your tuition fees and due dates" />
      {isLoading ? (
        <Spinner />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <StatCard label="Outstanding" value={fmtMoney(outstanding)} icon={Wallet} tone={pending.some((f) => f.is_overdue) ? "red" : "brand"} hint={`${pending.length} pending`} />
            <StatCard label="Next due" value={pending[0] ? fmtDate(pending[0].due_date) : "—"} icon={CalendarClock} tone="amber" hint={pending[0]?.title} />
          </div>
          <Card>
            {fees.length === 0 ? (
              <EmptyState icon={Wallet} title="No fees yet" />
            ) : (
              <ul className="divide-y divide-slate-100">
                {fees.map((f) => (
                  <li key={f.id}>
                    <button onClick={() => setSelected(f.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50 sm:px-5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{f.title}</p>
                        <p className="truncate text-sm text-slate-500">
                          {f.status === "PAID" ? `Paid ${fmtDate(f.paid_on)}` : `Due ${fmtDate(f.due_date)}`}
                          {f.flip_count > 0 && f.status === "PENDING" && ` · moved from ${fmtDate(f.original_due_date)}`}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold tabular-nums">{fmtMoney(f.amount)}</p>
                        <FeeStatusBadge fee={f} />
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <p className="text-center text-sm text-slate-500">Questions about a fee? Message your centre's coordinator from Messages.</p>
        </div>
      )}
      <FeeDetailModal feeId={selected} onClose={() => setSelected(null)} readOnly />
    </>
  );
}

// ---------------------------------------------------------------- coordinator / admin

function ManageFees() {
  const [params, setParams] = useSearchParams();
  const status = (params.get("status") as StatusTab) || "PENDING";
  const search = params.get("search") ?? "";
  const page = Number(params.get("page") ?? 1);
  const studentId = params.get("student") ? Number(params.get("student")) : undefined;
  const openFee = params.get("fee") ? Number(params.get("fee")) : null;

  const { data: summary } = useFeeSummary();
  const { data, isLoading, isFetching, error, refetch } = useFees({ status: status === "ALL" ? undefined : status, search: search || undefined, student: studentId, page, page_size: PAGE_SIZE });
  const { data: student } = useUser(studentId);
  const [creating, setCreating] = useState(false);
  const [generating, setGenerating] = useState(false);

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    if (!("page" in patch) && !("fee" in patch)) next.delete("page");
    setParams(next, { replace: true });
  };

  const columns: Column<Fee>[] = [
    {
      key: "student",
      header: "Student",
      cell: (f) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-slate-900">{f.student.full_name}</p>
          <p className="truncate text-xs text-slate-500">{f.student_grade ? `Grade ${f.student_grade}` : f.student.email}</p>
        </div>
      ),
    },
    { key: "title", header: "Fee", cell: (f) => f.title, hideBelow: "md" },
    { key: "amount", header: "Amount", cell: (f) => <span className="font-medium tabular-nums">{fmtMoney(f.amount)}</span>, className: "text-right" },
    {
      key: "due",
      header: "Due date",
      cell: (f) => (
        <div>
          <p>{fmtDate(f.due_date)}</p>
          {f.flip_count > 0 && (
            <p className="flex items-center gap-1 text-xs text-slate-500">
              <History className="size-3" /> moved {f.flip_count}×
            </p>
          )}
        </div>
      ),
      hideBelow: "lg",
    },
    { key: "status", header: "Status", cell: (f) => <FeeStatusBadge fee={f} /> },
  ];

  return (
    <>
      <PageHeader
        title="Fees"
        description="Track due dates, move them when needed and record payments"
        actions={
          <>
            <Button variant="secondary" icon={<Sparkles className="size-4" />} onClick={() => setGenerating(true)}>
              Generate monthly
            </Button>
            <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
              Add fee
            </Button>
          </>
        }
      />
      {summary && (
        <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Overdue" value={fmtMoney(summary.overdue_amount)} icon={AlertTriangle} tone="red" hint={`${summary.overdue_count} fees · ${summary.students_with_overdue} students`} />
          <StatCard label="Due in 7 days" value={fmtMoney(summary.due_this_week_amount)} icon={CalendarClock} tone="amber" hint={`${summary.due_this_week_count} fees`} />
          <StatCard label="Outstanding" value={fmtMoney(summary.total_outstanding)} icon={Wallet} hint={`${summary.pending_count} pending`} />
          <StatCard label="Collected this month" value={fmtMoney(summary.collected_this_month)} icon={IndianRupee} tone="green" />
        </div>
      )}
      <Card>
        <div className="space-y-3 border-b border-slate-100 p-3 sm:p-4">
          <Tabs
            value={status}
            onChange={(v) => update({ status: v })}
            tabs={[
              { value: "OVERDUE", label: "Overdue", count: summary?.overdue_count },
              { value: "DUE_SOON", label: "Due soon", count: summary?.due_this_week_count },
              { value: "PENDING", label: "All pending", count: summary?.pending_count },
              { value: "PAID", label: "Paid" },
              { value: "WAIVED", label: "Waived" },
              { value: "ALL", label: "Everything" },
            ]}
          />
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput value={search} onChange={(v) => update({ search: v })} placeholder="Search student or fee" className="w-full sm:max-w-xs" />
            {studentId && (
              <Badge tone="brand" className="py-1">
                {student?.full_name ?? "Student"}
                <button onClick={() => update({ student: null })} className="ml-1 font-semibold" aria-label="Clear student filter">
                  ×
                </button>
              </Badge>
            )}
          </div>
        </div>
        {isLoading ? (
          <Spinner />
        ) : error ? (
          <div className="p-4">
            <ErrorState error={error} onRetry={refetch} />
          </div>
        ) : (
          <>
            <DataTable
              rows={data?.items ?? []}
              columns={columns}
              rowKey={(f) => f.id}
              loading={isFetching}
              onRowClick={(f) => update({ fee: String(f.id) })}
              empty={<EmptyState icon={Wallet} title={status === "OVERDUE" ? "Nothing overdue" : "No fees here"} />}
              mobileCard={(f) => (
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{f.student.full_name}</p>
                    <p className="truncate text-sm text-slate-500">
                      {f.title} · {fmtDate(f.due_date)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold tabular-nums">{fmtMoney(f.amount)}</p>
                    <FeeStatusBadge fee={f} />
                  </div>
                </div>
              )}
            />
            <Pagination page={page} pageSize={PAGE_SIZE} count={data?.count ?? 0} onChange={(p) => update({ page: String(p) })} />
          </>
        )}
      </Card>
      <FeeDetailModal feeId={openFee} onClose={() => update({ fee: null })} />
      <CreateFeeModal open={creating} onClose={() => setCreating(false)} defaultStudent={studentId} />
      <GenerateModal open={generating} onClose={() => setGenerating(false)} />
    </>
  );
}

// ---------------------------------------------------------------- detail

function FeeDetailModal({ feeId, onClose, readOnly }: { feeId: number | null; onClose: () => void; readOnly?: boolean }) {
  const { data: fee, isLoading } = useFee(feeId ?? undefined);
  const m = useFeeMutations();
  const [confirm, dialog] = useConfirm();
  const [action, setAction] = useState<"flip" | "pay" | null>(null);

  if (!feeId) return dialog;
  const pending = fee?.status === "PENDING";

  return (
    <>
      <Modal
        open={!action}
        onClose={onClose}
        size="lg"
        title={fee ? fee.title : "Fee"}
        description={fee ? `${fee.student.full_name}${fee.student_grade ? ` · Grade ${fee.student_grade}` : ""}` : undefined}
        footer={
          fee &&
          !readOnly && (
            <>
              <Button
                variant="ghost"
                className="text-rose-600 hover:bg-rose-50 sm:mr-auto"
                icon={<Trash2 className="size-4" />}
                onClick={() =>
                  confirm({
                    title: "Delete this fee record?",
                    message: "Its due-date history will be deleted too.",
                    confirmLabel: "Delete",
                    danger: true,
                    onConfirm: async () => {
                      await m.remove.mutateAsync(fee.id);
                      onClose();
                    },
                  })
                }
              >
                Delete
              </Button>
              {pending && (
                <>
                  <Button
                    variant="secondary"
                    onClick={() =>
                      confirm({
                        title: "Waive this fee?",
                        message: "It will no longer count as outstanding.",
                        confirmLabel: "Waive",
                        onConfirm: () => m.update.mutateAsync({ id: fee.id, status: "WAIVED" }),
                      })
                    }
                  >
                    Waive
                  </Button>
                  <Button variant="secondary" icon={<BellRing className="size-4" />} loading={m.remind.isPending} onClick={() => m.remind.mutate(fee.id)}>
                    Remind
                  </Button>
                  <Button variant="secondary" icon={<CalendarSync className="size-4" />} onClick={() => setAction("flip")}>
                    Change due date
                  </Button>
                  <Button variant="success" icon={<CheckCircle2 className="size-4" />} onClick={() => setAction("pay")}>
                    Mark paid
                  </Button>
                </>
              )}
              {fee.status === "WAIVED" && (
                <Button variant="secondary" loading={m.update.isPending} onClick={() => m.update.mutate({ id: fee.id, status: "PENDING" })}>
                  Reinstate
                </Button>
              )}
            </>
          )
        }
      >
        {isLoading || !fee ? (
          <Spinner />
        ) : (
          <div className="space-y-5">
            <div className="flex items-center justify-between rounded-xl bg-slate-50 p-4">
              <div>
                <p className="text-sm text-slate-500">Amount</p>
                <p className="text-2xl font-bold tabular-nums">{fmtMoney(fee.amount)}</p>
              </div>
              <FeeStatusBadge fee={fee} />
            </div>
            <DescriptionList
              items={[
                { label: "Due date", value: fmtDate(fee.due_date) },
                { label: "Original due date", value: fee.flip_count ? fmtDate(fee.original_due_date) : "Same" },
                ...(fee.status === "PAID"
                  ? [
                      { label: "Paid on", value: fmtDate(fee.paid_on) },
                      { label: "Amount paid", value: fmtMoney(fee.paid_amount) },
                      { label: "Mode", value: fee.payment_mode ? PAYMENT_MODE_LABEL[fee.payment_mode] : "" },
                      { label: "Reference", value: fee.reference },
                    ]
                  : []),
                ...(fee.notes ? [{ label: "Notes", value: <span className="whitespace-pre-line">{fee.notes}</span> }] : []),
              ]}
            />
            {!readOnly && (
              <Link to={`/users/${fee.student.id}`} className="inline-block text-sm font-medium text-brand-600 hover:text-brand-700">
                View student profile →
              </Link>
            )}
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <History className="size-4" /> Due date history
              </p>
              {fee.due_date_changes.length === 0 ? (
                <p className="text-sm text-slate-500">The due date has never been changed.</p>
              ) : (
                <ol className="relative space-y-4 border-l border-slate-200 pl-5">
                  {fee.due_date_changes.map((c) => (
                    <li key={c.id} className="relative">
                      <span className="absolute top-1.5 -left-[25px] size-2.5 rounded-full bg-brand-500 ring-4 ring-white" />
                      <p className="text-sm font-medium">
                        {fmtDate(c.previous_date)} → {fmtDate(c.new_date)}
                        <span className="ml-2 text-xs font-normal text-slate-500">
                          {dayjs(c.new_date).isAfter(c.previous_date) ? `+${dayjs(c.new_date).diff(c.previous_date, "day")} days` : `${dayjs(c.new_date).diff(c.previous_date, "day")} days`}
                        </span>
                      </p>
                      <p className="text-sm text-slate-600">{c.reason}</p>
                      <p className="text-xs text-slate-400">
                        {c.changed_by?.full_name ?? "Someone"} · {fmtDateTime(c.changed_at)}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        )}
      </Modal>
      {fee && <FlipModal fee={fee} open={action === "flip"} onClose={() => setAction(null)} />}
      {fee && <MarkPaidModal fee={fee} open={action === "pay"} onClose={() => setAction(null)} />}
      {dialog}
    </>
  );
}

const QUICK_FLIPS = [7, 15, 30];

function FlipModal({ fee, open, onClose }: { fee: FeeDetail; open: boolean; onClose: () => void }) {
  const { flip } = useFeeMutations();
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");
  const [err, setErr] = useState<Record<string, string>>({});
  useEffect(() => {
    if (open) {
      setDate(dayjs(fee.due_date).add(7, "day").format("YYYY-MM-DD"));
      setReason("");
      setErr({});
    }
  }, [open, fee.due_date]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title="Change due date"
      description={`Currently due ${fmtDate(fee.due_date)}. The change is logged and the student is notified.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Back
          </Button>
          <Button
            loading={flip.isPending}
            onClick={async () => {
              const e: Record<string, string> = {};
              if (!date) e.date = "Pick a date";
              else if (date === fee.due_date) e.date = "Pick a different date";
              if (reason.trim().length < 3) e.reason = "Add a short reason (at least 3 characters)";
              setErr(e);
              if (Object.keys(e).length) return;
              try {
                await flip.mutateAsync({ id: fee.id, new_date: date, reason: reason.trim() });
                toast.success(`Due date moved to ${fmtDate(date)}`);
                onClose();
              } catch (x) {
                setErr({ form: errorMessage(x) });
              }
            }}
          >
            Save new date
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {err.form && <p className="text-sm text-rose-600">{err.form}</p>}
        <div className="flex flex-wrap gap-2">
          {QUICK_FLIPS.map((d) => {
            const value = dayjs(fee.due_date).add(d, "day").format("YYYY-MM-DD");
            return (
              <Button key={d} size="sm" variant={date === value ? "primary" : "secondary"} onClick={() => setDate(value)}>
                +{d} days
              </Button>
            );
          })}
        </div>
        <Input label="New due date" type="date" value={date} onChange={(e) => setDate(e.target.value)} error={err.date} />
        <Textarea label="Reason" rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} error={err.reason} placeholder="e.g. Parent requested extension until salary date" />
      </div>
    </Modal>
  );
}

function MarkPaidModal({ fee, open, onClose }: { fee: FeeDetail; open: boolean; onClose: () => void }) {
  const { markPaid } = useFeeMutations();
  const [paidOn, setPaidOn] = useState("");
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<PaymentMode>("UPI");
  const [reference, setReference] = useState("");
  useEffect(() => {
    if (open) {
      setPaidOn(dayjs().format("YYYY-MM-DD"));
      setAmount(String(Number(fee.amount)));
      setMode("UPI");
      setReference("");
    }
  }, [open, fee.amount]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title="Record payment"
      description={`${fee.student.full_name} · ${fee.title}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Back
          </Button>
          <Button
            variant="success"
            loading={markPaid.isPending}
            onClick={async () => {
              await markPaid.mutateAsync({ id: fee.id, paid_on: paidOn, paid_amount: amount || undefined, payment_mode: mode, reference });
              toast.success("Payment recorded");
              onClose();
            }}
          >
            Mark paid
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Paid on" type="date" max={dayjs().format("YYYY-MM-DD")} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />
        <Input label="Amount (₹)" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <Select label="Mode" value={mode} onChange={(e) => setMode(e.target.value as PaymentMode)} options={PAYMENT_MODES.map((m) => ({ value: m, label: PAYMENT_MODE_LABEL[m]! }))} />
        <Input label="Reference" placeholder="UPI ref / receipt no." value={reference} onChange={(e) => setReference(e.target.value)} />
      </div>
    </Modal>
  );
}

function CreateFeeModal({ open, onClose, defaultStudent }: { open: boolean; onClose: () => void; defaultStudent?: number }) {
  const { data: students } = useUsers({ role: "STUDENT", blocked: false, page_size: 200 }, open);
  const { create } = useFeeMutations();
  const [v, setV] = useState({ student: "", title: "", amount: "", due_date: "", notes: "" });
  const [err, setErr] = useState<Record<string, string>>({});
  useEffect(() => {
    if (open) {
      setV({ student: defaultStudent ? String(defaultStudent) : "", title: `${dayjs().format("MMMM YYYY")} tuition`, amount: "", due_date: dayjs().add(7, "day").format("YYYY-MM-DD"), notes: "" });
      setErr({});
    }
  }, [open, defaultStudent]);
  // Pre-fill the amount from the student's monthly fee.
  const pick = (id: string) => {
    const s = students?.items.find((x) => String(x.id) === id);
    setV((cur) => ({ ...cur, student: id, amount: cur.amount || (s?.student_profile && Number(s.student_profile.monthly_fee) ? String(Number(s.student_profile.monthly_fee)) : "") }));
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add a fee"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={create.isPending}
            onClick={async () => {
              const e: Record<string, string> = {};
              if (!v.student) e.student = "Choose a student";
              if (!v.title.trim()) e.title = "Required";
              if (!v.amount || Number.isNaN(Number(v.amount)) || Number(v.amount) < 0) e.amount = "Enter an amount";
              if (!v.due_date) e.due_date = "Required";
              setErr(e);
              if (Object.keys(e).length) return;
              await create.mutateAsync({ ...v, student: Number(v.student) });
              toast.success("Fee added");
              onClose();
            }}
          >
            Add fee
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Student"
          required
          containerClassName="sm:col-span-2"
          placeholder="Choose a student"
          options={(students?.items ?? []).map((s) => ({ value: s.id, label: s.full_name }))}
          value={v.student}
          onChange={(e) => pick(e.target.value)}
          error={err.student}
        />
        <Input label="Title" required containerClassName="sm:col-span-2" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} error={err.title} />
        <Input label="Amount (₹)" required inputMode="decimal" value={v.amount} onChange={(e) => setV({ ...v, amount: e.target.value })} error={err.amount} />
        <Input label="Due date" required type="date" value={v.due_date} onChange={(e) => setV({ ...v, due_date: e.target.value })} error={err.due_date} />
        <Textarea label="Notes" rows={2} containerClassName="sm:col-span-2" value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} />
      </div>
    </Modal>
  );
}

function GenerateModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { generate } = useFeeMutations();
  const next = dayjs().add(1, "month").startOf("month");
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  useEffect(() => {
    if (open) {
      setTitle(`${next.format("MMMM YYYY")} tuition`);
      setDue(next.add(4, "day").format("YYYY-MM-DD"));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title="Generate monthly fees"
      description="Creates a fee for every active student with a monthly fee set. Students who already have a fee with this title are skipped."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={generate.isPending}
            disabled={!title.trim() || !due}
            onClick={async () => {
              const r = await generate.mutateAsync({ title: title.trim(), due_date: due });
              toast.success(`Created ${r.created} fee${r.created === 1 ? "" : "s"}${r.skipped ? `, skipped ${r.skipped}` : ""}.`);
              onClose();
            }}
          >
            Generate
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <Input label="Due date" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
      </div>
    </Modal>
  );
}

