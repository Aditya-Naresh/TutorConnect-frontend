import { ArrowLeft, CheckCircle2, Clock, Pencil, Trash2, XCircle } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { Button, LinkButton } from "@/components/ui/Button";
import { Badge, Card, CardBody, DescriptionList, ErrorState, ProgressBar, Spinner } from "@/components/ui/Display";
import { useConfirm } from "@/components/ui/Modal";
import { dayjs, fmtDateTime, fmtPct } from "@/lib/format";
import { useTest, useTestMutations } from "@/lib/queries";
import type { Question, TestDetail } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useMe } from "@/store/auth";
import { TestStatus } from "./TestsPage";

export function TestDetailPage() {
  const { id } = useParams();
  const me = useMe();
  const { data: test, isLoading, error, refetch } = useTest(Number(id));

  if (isLoading) return <Spinner />;
  if (error || !test) return <ErrorState error={error} onRetry={refetch} />;

  const submitted = !!test.attempt?.submitted_at;
  if (me.role === "STUDENT" && !submitted) return test.attempt ? <TakeTest test={test} /> : <TestIntro test={test} />;
  return <TestReview test={test} />;
}

function Header({ test, children }: { test: TestDetail; children?: React.ReactNode }) {
  return (
    <>
      <Link to="/tests" className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4" /> Tests
      </Link>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{test.title}</h1>
            <TestStatus t={test} />
          </div>
          <p className="mt-1 text-sm text-slate-500">{[test.subject, test.topic].filter(Boolean).join(" · ")}</p>
        </div>
        {children}
      </div>
    </>
  );
}

function TestIntro({ test }: { test: TestDetail }) {
  const { start } = useTestMutations();
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Header test={test} />
      <Card>
        <CardBody className="space-y-5">
          <DescriptionList
            items={[
              { label: "Questions", value: test.question_count },
              { label: "Total marks", value: test.max_score },
              { label: "Time limit", value: test.duration_minutes ? `${test.duration_minutes} minutes` : "No limit" },
              { label: "Due", value: test.due_at ? fmtDateTime(test.due_at) : "No deadline" },
              { label: "Set by", value: test.tutor.full_name },
            ]}
          />
          {test.instructions && <p className="rounded-lg bg-slate-50 p-3 text-sm whitespace-pre-line text-slate-700">{test.instructions}</p>}
          <p className="text-sm text-slate-500">
            {test.duration_minutes ? "The timer starts as soon as you begin. " : ""}You can only submit once. Your answers and the correct ones are shown after you submit.
          </p>
          <Button size="lg" className="w-full sm:w-auto" loading={start.isPending} onClick={() => start.mutate(test.id)}>
            Start test
          </Button>
        </CardBody>
      </Card>
    </div>
  );
}

function TakeTest({ test }: { test: TestDetail }) {
  const storageKey = `tc-test-${test.id}`;
  const [answers, setAnswers] = useState<Record<string, number>>(() => {
    try {
      return JSON.parse(localStorage.getItem(storageKey) || "{}");
    } catch {
      return {};
    }
  });
  const { submit } = useTestMutations();
  const [confirm, dialog] = useConfirm();
  const submittedRef = useRef(false);

  useEffect(() => localStorage.setItem(storageKey, JSON.stringify(answers)), [answers, storageKey]);

  const doSubmit = useCallback(async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    try {
      const result = await submit.mutateAsync({ id: test.id, answers });
      localStorage.removeItem(storageKey);
      toast.success(`Submitted! You scored ${fmtPct(result.attempt?.percentage)}.`);
      window.scrollTo({ top: 0 });
    } catch {
      submittedRef.current = false;
    }
  }, [answers, storageKey, submit, test.id]);

  // Countdown when the test has a time limit; auto-submit at zero.
  const deadline = test.duration_minutes && test.attempt ? dayjs(test.attempt.started_at).add(test.duration_minutes, "minute") : null;
  const [remaining, setRemaining] = useState(() => (deadline ? deadline.diff(dayjs(), "second") : null));
  useEffect(() => {
    if (!deadline) return;
    const t = setInterval(() => setRemaining(deadline.diff(dayjs(), "second")), 1000);
    return () => clearInterval(t);
  }, [deadline?.valueOf()]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (remaining !== null && remaining <= 0) {
      toast.info("Time's up. Submitting your answers.");
      void doSubmit();
    }
  }, [remaining, doSubmit]);

  const answered = test.questions.filter((q) => answers[q.id] !== undefined).length;
  const total = test.questions.length;

  return (
    <div className="mx-auto max-w-2xl space-y-5 pb-28">
      <Header test={test} />
      {test.instructions && <p className="rounded-lg bg-slate-50 p-3 text-sm whitespace-pre-line text-slate-700">{test.instructions}</p>}
      <ol className="space-y-4">
        {test.questions.map((q, i) => (
          <li key={q.id}>
            <Card>
              <CardBody className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-medium whitespace-pre-line text-slate-900">
                    <span className="text-slate-400">{i + 1}.</span> {q.text}
                  </p>
                  <span className="shrink-0 text-xs text-slate-500">
                    {q.marks} mark{q.marks === 1 ? "" : "s"}
                  </span>
                </div>
                <div className="space-y-2" role="radiogroup">
                  {q.options.map((opt, oi) => {
                    const selected = answers[q.id] === oi;
                    return (
                      <button
                        key={oi}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setAnswers((a) => ({ ...a, [q.id]: oi }))}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm ring-1 transition ring-inset",
                          selected ? "bg-brand-50 font-medium text-brand-800 ring-2 ring-brand-500" : "ring-slate-200 hover:bg-slate-50",
                        )}
                      >
                        <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold", selected ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600")}>
                          {String.fromCharCode(65 + oi)}
                        </span>
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </CardBody>
            </Card>
          </li>
        ))}
      </ol>
      <div className="safe-bottom fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:left-64">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">
              {answered} of {total} answered
            </p>
            <ProgressBar value={(answered / total) * 100} className="mt-1" />
          </div>
          {remaining !== null && (
            <span className={cn("inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold tabular-nums", remaining < 60 ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-700")}>
              <Clock className="size-4" />
              {Math.max(0, Math.floor(remaining / 60))}:{String(Math.max(0, remaining % 60)).padStart(2, "0")}
            </span>
          )}
          <Button
            loading={submit.isPending}
            onClick={() =>
              answered < total
                ? confirm({
                    title: "Submit with unanswered questions?",
                    message: `You've answered ${answered} of ${total}. Unanswered questions score zero.`,
                    confirmLabel: "Submit anyway",
                    onConfirm: doSubmit,
                  })
                : doSubmit()
            }
          >
            Submit
          </Button>
        </div>
      </div>
      {dialog}
    </div>
  );
}

function TestReview({ test }: { test: TestDetail }) {
  const me = useMe();
  const navigate = useNavigate();
  const { remove } = useTestMutations();
  const [confirm, dialog] = useConfirm();
  const attempt = test.attempt;
  const submitted = !!attempt?.submitted_at;
  const isOwner = me.role === "TUTOR" && me.id === test.tutor.id;
  const isStudent = me.role === "STUDENT";

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Header test={test}>
        {isOwner && (
          <div className="flex gap-2">
            <LinkButton to={`/tests/${test.id}/edit`} variant="secondary" size="sm" icon={<Pencil className="size-4" />}>
              Edit
            </LinkButton>
            <Button
              variant="ghost"
              size="sm"
              className="text-rose-600 hover:bg-rose-50"
              icon={<Trash2 className="size-4" />}
              onClick={() =>
                confirm({
                  title: "Delete this test?",
                  message: submitted ? "The student's result will also be removed and their performance recalculated." : undefined,
                  confirmLabel: "Delete",
                  danger: true,
                  onConfirm: async () => {
                    await remove.mutateAsync(test.id);
                    navigate("/tests", { replace: true });
                  },
                })
              }
            >
              Delete
            </Button>
          </div>
        )}
      </Header>

      <Card>
        <CardBody>
          {submitted && attempt ? (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="flex-1">
                <p className="text-sm text-slate-500">{isStudent ? "Your score" : `${test.student.full_name}'s score`}</p>
                <p className="text-3xl font-bold tabular-nums">
                  {Number(attempt.score)}/{Number(attempt.max_score)} <span className="text-lg font-medium text-slate-500">({fmtPct(attempt.percentage)})</span>
                </p>
                <ProgressBar value={attempt.percentage} className="mt-2" />
              </div>
              <div className="text-sm text-slate-500 sm:text-right">
                Submitted {fmtDateTime(attempt.submitted_at)}
                {test.duration_minutes && <p>Took {Math.max(1, dayjs(attempt.submitted_at).diff(dayjs(attempt.started_at), "minute"))} min</p>}
              </div>
            </div>
          ) : (
            <DescriptionList
              items={[
                { label: "Student", value: test.student.full_name },
                { label: "Status", value: !test.is_published ? "Draft (not visible to student)" : attempt ? "Started, not yet submitted" : "Not started" },
                { label: "Due", value: test.due_at ? fmtDateTime(test.due_at) : "No deadline" },
                { label: "Time limit", value: test.duration_minutes ? `${test.duration_minutes} minutes` : "No limit" },
              ]}
            />
          )}
        </CardBody>
      </Card>

      <ol className="space-y-4">
        {test.questions.map((q, i) => (
          <ReviewQuestion key={q.id} q={q} index={i} chosen={submitted ? test.answers?.[q.id] : undefined} submitted={submitted} />
        ))}
      </ol>
      {dialog}
    </div>
  );
}

function ReviewQuestion({ q, index, chosen, submitted }: { q: Question; index: number; chosen?: number; submitted: boolean }) {
  const correct = submitted && chosen === q.correct_option;
  return (
    <li>
      <Card className={cn(submitted && (correct ? "ring-emerald-200" : "ring-rose-200"))}>
        <CardBody className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <p className="font-medium whitespace-pre-line">
              <span className="text-slate-400">{index + 1}.</span> {q.text}
            </p>
            {submitted ? (
              correct ? (
                <Badge tone="green">+{q.marks}</Badge>
              ) : (
                <Badge tone="red">{chosen === undefined ? "Skipped" : "0"}</Badge>
              )
            ) : (
              <span className="shrink-0 text-xs text-slate-500">
                {q.marks} mark{q.marks === 1 ? "" : "s"}
              </span>
            )}
          </div>
          <ul className="space-y-1.5">
            {q.options.map((opt, oi) => {
              const isCorrect = q.correct_option === oi;
              const isChosen = chosen === oi;
              return (
                <li
                  key={oi}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm",
                    isCorrect ? "bg-emerald-50 text-emerald-900" : isChosen ? "bg-rose-50 text-rose-900" : "text-slate-700",
                  )}
                >
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white text-xs font-semibold ring-1 ring-slate-200">{String.fromCharCode(65 + oi)}</span>
                  <span className="flex-1">{opt}</span>
                  {isCorrect && <CheckCircle2 className="size-4 text-emerald-600" />}
                  {isChosen && !isCorrect && <XCircle className="size-4 text-rose-600" />}
                </li>
              );
            })}
          </ul>
          {q.explanation && <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">💡 {q.explanation}</p>}
        </CardBody>
      </Card>
    </li>
  );
}
