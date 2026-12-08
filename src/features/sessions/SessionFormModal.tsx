import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Form";
import { Modal } from "@/components/ui/Modal";
import { toApiError } from "@/lib/api";
import { dayjs, fromLocalInput, toLocalInput } from "@/lib/format";
import { useMyStudents, useSessionMutations, useSubjects } from "@/lib/queries";
import type { ID, Session } from "@/lib/types";

const DURATIONS = [30, 45, 60, 90, 120];

const schema = z.object({
  student: z.string().min(1, "Choose a student"),
  start: z
    .string()
    .min(1, "Pick a date and time")
    .refine((v) => dayjs(v).isAfter(dayjs()), "Choose a time in the future"),
  duration: z.string(),
  subject: z.string(),
  topic: z.string().max(200),
});
type Values = z.infer<typeof schema>;

function nextSlot() {
  const d = dayjs().add(1, "hour").startOf("hour");
  return toLocalInput(d.toISOString());
}

export function SessionFormModal({
  open,
  onClose,
  session,
  defaultStudent,
  defaultDate,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  session?: Session;
  defaultStudent?: ID;
  defaultDate?: string;
  onSaved?: (s: Session) => void;
}) {
  const { data: students } = useMyStudents(open);
  const { data: subjects } = useSubjects(open);
  const { create, update } = useSessionMutations();

  const initial = (): Values =>
    session
      ? {
          student: String(session.student ?? ""),
          start: toLocalInput(session.start_time),
          duration: String(session.duration_minutes),
          subject: session.subject ? String(session.subject) : "",
          topic: session.topic,
        }
      : {
          student: defaultStudent ? String(defaultStudent) : "",
          start: defaultDate && dayjs(defaultDate).isAfter(dayjs()) ? toLocalInput(dayjs(defaultDate).hour(16).toISOString()) : nextSlot(),
          duration: "60",
          subject: "",
          topic: "",
        };

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: initial() });

  useEffect(() => {
    if (open) reset(initial());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, session, defaultStudent, defaultDate]);

  const durations = session && !DURATIONS.includes(session.duration_minutes) ? [...DURATIONS, session.duration_minutes].sort((a, b) => a - b) : DURATIONS;

  const onSubmit = async (v: Values) => {
    const start = fromLocalInput(v.start)!;
    const end = dayjs(start).add(Number(v.duration), "minute").toISOString();
    const body = { start_time: start, end_time: end, subject: v.subject ? Number(v.subject) : null, topic: v.topic.trim() };
    try {
      const saved = session ? await update.mutateAsync({ id: session.id, ...body }) : await create.mutateAsync({ student: Number(v.student), ...body });
      toast.success(session ? "Session updated" : "Session scheduled. Your student has been notified.");
      onSaved?.(saved);
      onClose();
    } catch (e) {
      const err = toApiError(e);
      const map: Record<string, keyof Values> = { start_time: "start", end_time: "duration", student: "student", subject: "subject", topic: "topic" };
      for (const [field, messages] of Object.entries(err.fieldErrors)) {
        const target = map[field];
        if (target) setError(target, { message: messages.join(" ") });
        else toast.error(messages.join(" "));
      }
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={session ? "Reschedule session" : "Schedule a session"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="session-form" loading={isSubmitting}>
            {session ? "Save" : "Schedule"}
          </Button>
        </>
      }
    >
      <form id="session-form" onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Select
          label="Student"
          required
          containerClassName="sm:col-span-2"
          disabled={!!session}
          placeholder={students?.length === 0 ? "No students assigned to you" : "Choose a student"}
          options={(students ?? []).map((s) => ({ value: s.id, label: s.grade ? `${s.full_name} (Grade ${s.grade})` : s.full_name }))}
          error={errors.student?.message}
          {...register("student")}
        />
        <Input label="Starts" type="datetime-local" required error={errors.start?.message} {...register("start")} />
        <Select label="Duration" options={durations.map((d) => ({ value: d, label: d < 60 ? `${d} min` : `${d / 60} hr${d > 60 ? "s" : ""}`.replace("1.5 hrs", "1½ hrs") }))} error={errors.duration?.message} {...register("duration")} />
        <Select
          label="Subject"
          placeholder={subjects?.length ? "No subject" : "Add subjects in your profile"}
          options={(subjects ?? []).map((s) => ({ value: s.id, label: s.name }))}
          error={errors.subject?.message}
          {...register("subject")}
        />
        <Input label="Topic" placeholder="e.g. Quadratic equations" error={errors.topic?.message} {...register("topic")} />
      </form>
    </Modal>
  );
}
