import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDown, ArrowLeft, ArrowUp, CheckCircle2, Circle, Copy, Plus, Trash2, X } from "lucide-react";
import { useEffect } from "react";
import { useFieldArray, useForm, type Control, type UseFormRegister, useWatch, type FieldErrors } from "react-hook-form";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader, ErrorState, PageHeader, Spinner } from "@/components/ui/Display";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/Form";
import { fmtDateTime, fromLocalInput, toLocalInput } from "@/lib/format";
import { useMyStudents, useSession, useTest, useTestMutations } from "@/lib/queries";
import type { TestDetail } from "@/lib/types";
import { cn } from "@/lib/utils";

const questionSchema = z
  .object({
    text: z.string().trim().min(1, "Write the question"),
    options: z.array(z.object({ value: z.string() })).min(2),
    correct_option: z.number().int().min(0),
    marks: z.coerce.number<number>().int().min(1, "Min 1").max(100),
    explanation: z.string(),
  })
  .superRefine((q, ctx) => {
    const filled = q.options.filter((o) => o.value.trim());
    if (filled.length < 2) ctx.addIssue({ code: "custom", path: ["options"], message: "Add at least two options" });
    if (!q.options[q.correct_option]?.value.trim()) ctx.addIssue({ code: "custom", path: ["correct_option"], message: "Mark a filled option as correct" });
  });

const schema = z
  .object({
    student: z.string(),
    session: z.string(),
    title: z.string().trim().min(1, "Give the test a title").max(200),
    subject: z.string().max(100),
    topic: z.string().max(200),
    instructions: z.string(),
    duration_minutes: z.string().regex(/^\d*$/, "Minutes only"),
    due_at: z.string(),
    is_published: z.boolean(),
    questions: z.array(questionSchema).min(1, "Add at least one question"),
  })
  .refine((v) => v.session || v.student, { path: ["student"], message: "Choose a student" });
type Values = z.infer<typeof schema>;
type QuestionValues = Values["questions"][number];

const blankQuestion = (): QuestionValues => ({ text: "", options: [{ value: "" }, { value: "" }, { value: "" }, { value: "" }], correct_option: 0, marks: 1, explanation: "" });

function fromTest(t: TestDetail): Values {
  return {
    student: String(t.student.id),
    session: t.session ? String(t.session) : "",
    title: t.title,
    subject: t.subject,
    topic: t.topic,
    instructions: t.instructions,
    duration_minutes: t.duration_minutes ? String(t.duration_minutes) : "",
    due_at: toLocalInput(t.due_at),
    is_published: t.is_published,
    questions: t.questions.map((q) => ({
      text: q.text,
      options: q.options.map((value) => ({ value })),
      correct_option: q.correct_option ?? 0,
      marks: q.marks,
      explanation: q.explanation ?? "",
    })),
  };
}

export function TestBuilderPage() {
  const { id } = useParams();
  const editingId = id ? Number(id) : undefined;
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const sessionParam = params.get("session");
  const { data: existing, isLoading: loadingTest, error } = useTest(editingId);
  const { data: session } = useSession(sessionParam ? Number(sessionParam) : undefined);
  const { data: students } = useMyStudents();
  const { create, update } = useTestMutations();

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      student: params.get("student") ?? "",
      session: sessionParam ?? "",
      title: "",
      subject: "",
      topic: "",
      instructions: "",
      duration_minutes: "",
      due_at: "",
      is_published: true,
      questions: [blankQuestion()],
    },
  });
  const questions = useFieldArray({ control, name: "questions" });

  useEffect(() => {
    if (existing) reset(fromTest(existing));
  }, [existing, reset]);

  // Pre-fill from the session the test is for.
  useEffect(() => {
    if (session && !editingId) {
      setValue("student", String(session.student ?? ""));
      setValue("subject", session.subject_name);
      setValue("topic", session.topic);
      setValue("title", `${session.topic || session.subject_name || "Session"} check`);
    }
  }, [session, editingId, setValue]);

  const locked = !!existing?.attempt?.submitted_at;

  const onSubmit = async (v: Values) => {
    const payload = {
      title: v.title,
      subject: v.subject,
      topic: v.topic,
      instructions: v.instructions,
      duration_minutes: v.duration_minutes ? Number(v.duration_minutes) : null,
      due_at: fromLocalInput(v.due_at),
      is_published: v.is_published,
      ...(locked
        ? {}
        : {
            questions: v.questions.map((q) => {
              // Drop blank options and remap the correct index.
              const kept = q.options.map((o, i) => ({ value: o.value.trim(), i })).filter((o) => o.value);
              return {
                text: q.text.trim(),
                options: kept.map((o) => o.value),
                correct_option: Math.max(0, kept.findIndex((o) => o.i === q.correct_option)),
                marks: q.marks,
                explanation: q.explanation.trim(),
              };
            }),
          }),
    };
    const saved = editingId
      ? await update.mutateAsync({ id: editingId, ...payload })
      : await create.mutateAsync({ ...payload, questions: payload.questions!, session: v.session ? Number(v.session) : null, student: v.session ? null : Number(v.student) });
    toast.success(editingId ? "Test updated" : v.is_published ? "Test published. Your student has been notified." : "Draft saved");
    navigate(`/tests/${saved.id}`, { replace: true });
  };

  if (editingId && loadingTest) return <Spinner />;
  if (editingId && error) return <ErrorState error={error} />;

  return (
    <form onSubmit={handleSubmit(onSubmit, () => toast.error("Please fix the highlighted fields."))} noValidate className="mx-auto max-w-3xl space-y-5 pb-24">
      <Link to={editingId ? `/tests/${editingId}` : "/tests"} className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4" /> Back
      </Link>
      <PageHeader
        title={editingId ? "Edit test" : "New test"}
        description={session ? `For ${session.student_name}'s session on ${fmtDateTime(session.start_time)}` : "Multiple-choice questions, marked automatically"}
      />

      <Card>
        <CardHeader title="Details" />
        <CardBody className="grid gap-4 sm:grid-cols-2">
          {!session && !editingId && (
            <Select
              label="Student"
              required
              containerClassName="sm:col-span-2"
              placeholder="Choose a student"
              options={(students ?? []).map((s) => ({ value: s.id, label: s.full_name }))}
              error={errors.student?.message}
              {...register("student")}
            />
          )}
          <Input label="Title" required containerClassName="sm:col-span-2" error={errors.title?.message} {...register("title")} />
          <Input label="Subject" {...register("subject")} />
          <Input label="Topic" {...register("topic")} />
          <Input label="Time limit (minutes)" inputMode="numeric" placeholder="No limit" error={errors.duration_minutes?.message} {...register("duration_minutes")} />
          <Input label="Due by" type="datetime-local" {...register("due_at")} />
          <Textarea label="Instructions" rows={2} containerClassName="sm:col-span-2" placeholder="Optional" {...register("instructions")} />
          <div className="sm:col-span-2">
            <Checkbox label="Publish now" description="Unpublished tests are drafts your student can't see." {...register("is_published")} />
          </div>
        </CardBody>
      </Card>

      {locked && (
        <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
          This test has been submitted, so its questions can no longer change. You can still edit the details.
        </div>
      )}

      <div className="space-y-4">
        {questions.fields.map((field, index) => (
          <QuestionCard
            key={field.id}
            index={index}
            total={questions.fields.length}
            control={control}
            register={register}
            errors={errors.questions?.[index]}
            disabled={locked}
            onRemove={() => questions.remove(index)}
            onMove={(dir) => questions.move(index, index + dir)}
            onDuplicate={() => questions.insert(index + 1, structuredClone(getValues(`questions.${index}`)))}
            setCorrect={(i) => setValue(`questions.${index}.correct_option`, i, { shouldValidate: true })}
          />
        ))}
        {errors.questions?.root?.message && <p className="text-sm text-rose-600">{errors.questions.root.message}</p>}
        {!locked && (
          <Button variant="outline" className="w-full border-dashed" icon={<Plus className="size-4" />} onClick={() => questions.append(blankQuestion())}>
            Add question
          </Button>
        )}
      </div>

      <div className="safe-bottom fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:left-64">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <p className="text-sm text-slate-500">
            {questions.fields.length} question{questions.fields.length === 1 ? "" : "s"}
          </p>
          <Button type="submit" loading={isSubmitting}>
            {editingId ? "Save changes" : "Save test"}
          </Button>
        </div>
      </div>
    </form>
  );
}

function QuestionCard({
  index,
  total,
  control,
  register,
  errors,
  disabled,
  onRemove,
  onMove,
  onDuplicate,
  setCorrect,
}: {
  index: number;
  total: number;
  control: Control<Values>;
  register: UseFormRegister<Values>;
  errors?: FieldErrors<QuestionValues>;
  disabled: boolean;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
  onDuplicate: () => void;
  setCorrect: (i: number) => void;
}) {
  const options = useFieldArray({ control, name: `questions.${index}.options` });
  const correct = useWatch({ control, name: `questions.${index}.correct_option` });

  return (
    <Card>
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-2 sm:px-5">
        <span className="text-sm font-semibold text-slate-700">Question {index + 1}</span>
        {!disabled && (
          <div className="flex items-center">
            <Button variant="ghost" size="icon" className="size-8" onClick={() => onMove(-1)} disabled={index === 0} aria-label="Move up">
              <ArrowUp className="size-4" />
            </Button>
            <Button variant="ghost" size="icon" className="size-8" onClick={() => onMove(1)} disabled={index === total - 1} aria-label="Move down">
              <ArrowDown className="size-4" />
            </Button>
            <Button variant="ghost" size="icon" className="size-8" onClick={onDuplicate} aria-label="Duplicate">
              <Copy className="size-4" />
            </Button>
            <Button variant="ghost" size="icon" className="size-8 text-rose-600" onClick={onRemove} disabled={total === 1} aria-label="Delete question">
              <Trash2 className="size-4" />
            </Button>
          </div>
        )}
      </div>
      <CardBody className="space-y-4">
        <Textarea rows={2} placeholder="Type the question" disabled={disabled} error={errors?.text?.message} {...register(`questions.${index}.text`)} />
        <div className="space-y-2">
          <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">Options · tap the circle to mark the correct answer</p>
          {options.fields.map((opt, i) => (
            <div key={opt.id} className="flex items-center gap-2">
              <button
                type="button"
                disabled={disabled}
                onClick={() => setCorrect(i)}
                className={cn("shrink-0 rounded-full p-1", correct === i ? "text-emerald-600" : "text-slate-300 hover:text-slate-500")}
                aria-label={`Mark option ${i + 1} correct`}
                aria-pressed={correct === i}
              >
                {correct === i ? <CheckCircle2 className="size-5" /> : <Circle className="size-5" />}
              </button>
              <input
                className={cn(
                  "h-10 min-w-0 flex-1 rounded-lg border-0 px-3 text-sm ring-1 ring-slate-300 ring-inset focus:ring-2 focus:ring-brand-500 disabled:bg-slate-50",
                  correct === i && "bg-emerald-50/50 ring-emerald-300",
                )}
                placeholder={`Option ${i + 1}`}
                disabled={disabled}
                {...register(`questions.${index}.options.${i}.value`)}
              />
              {!disabled && options.fields.length > 2 && (
                <button
                  type="button"
                  onClick={() => {
                    options.remove(i);
                    if (correct === i) setCorrect(0);
                    else if (correct > i) setCorrect(correct - 1);
                  }}
                  className="rounded p-1 text-slate-400 hover:text-slate-600"
                  aria-label="Remove option"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
          ))}
          {(errors?.options?.message || errors?.options?.root?.message || errors?.correct_option?.message) && (
            <p className="text-sm text-rose-600">{errors?.options?.message ?? errors?.options?.root?.message ?? errors?.correct_option?.message}</p>
          )}
          {!disabled && options.fields.length < 8 && (
            <button type="button" onClick={() => options.append({ value: "" })} className="ml-9 text-sm font-medium text-brand-600 hover:text-brand-700">
              + Add option
            </button>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
          <Input label="Marks" type="number" min={1} max={100} disabled={disabled} error={errors?.marks?.message} {...register(`questions.${index}.marks`)} />
          <Input label="Explanation" placeholder="Shown to the student after they submit" disabled={disabled} {...register(`questions.${index}.explanation`)} />
        </div>
      </CardBody>
    </Card>
  );
}
