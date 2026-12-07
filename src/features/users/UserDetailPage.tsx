import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, BarChart3, Ban, Mail, MessageSquare, Pencil, Plus, ShieldCheck, Trash2, Wallet, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { z } from "zod";
import { Button, LinkButton } from "@/components/ui/Button";
import { Avatar, Badge, Card, CardBody, CardHeader, CategoryBadge, DescriptionList, EmptyState, ErrorState, ProgressBar, Spinner } from "@/components/ui/Display";
import { Input, Select } from "@/components/ui/Form";
import { Modal, useConfirm } from "@/components/ui/Modal";
import { toApiError } from "@/lib/api";
import { fmtDate, fmtDateTime, fmtMoney, fmtPct, ROLE_LABEL } from "@/lib/format";
import { useAssignmentMutations, useAssignments, useUser, useUserMutations, useUsers } from "@/lib/queries";
import type { Role, User } from "@/lib/types";
import { useMe } from "@/store/auth";
import { profileToValues, StudentProfileFields, studentProfileSchema, valuesToProfile } from "./StudentProfileFields";

const BACK: Record<Role, string> = {
  STUDENT: "/users?role=STUDENT",
  TUTOR: "/users?role=TUTOR",
  ADMIN: "/users?role=STAFF",
  SALES: "/users?role=STAFF",
  COORDINATOR: "/users?role=STAFF",
};

export function UserDetailPage() {
  const { id } = useParams();
  const me = useMe();
  const navigate = useNavigate();
  const { data: user, isLoading, error, refetch } = useUser(Number(id));
  const { update, remove, resendInvite } = useUserMutations();
  const [confirm, confirmDialog] = useConfirm();
  const [editing, setEditing] = useState(false);

  if (isLoading) return <Spinner />;
  if (error || !user) return <ErrorState error={error} onRetry={refetch} />;

  const isAdmin = me.role === "ADMIN";
  const canEditAccount = isAdmin || (me.role === "SALES" && user.role === "STUDENT");
  const canEditProfile = user.role === "STUDENT" && me.role !== "TUTOR";
  const canInvite = isAdmin || (me.role === "SALES" && user.role === "STUDENT");
  const profile = user.student_profile;

  return (
    <div className="space-y-5">
      <Link to={BACK[user.role]} className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4" /> Back
      </Link>

      <Card>
        <CardBody className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <Avatar name={user.full_name} src={user.profile_pic} size="xl" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{user.full_name}</h1>
              <Badge tone="violet">{ROLE_LABEL[user.role]}</Badge>
              {user.is_blocked ? <Badge tone="red">Blocked</Badge> : !user.is_verified ? <Badge tone="amber">Invite pending</Badge> : <Badge tone="green">Active</Badge>}
            </div>
            <p className="mt-1 truncate text-sm text-slate-500">
              {user.email}
              {user.phone_number && ` · ${user.phone_number}`}
            </p>
            <p className="mt-0.5 text-xs text-slate-400">
              Joined {fmtDate(user.date_joined)}
              {user.created_by && ` by ${user.created_by.full_name}`} · Last sign-in {user.last_login ? fmtDateTime(user.last_login) : "never"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <LinkButton to={`/chat/${user.id}`} variant="secondary" size="sm" icon={<MessageSquare className="size-4" />}>
              Message
            </LinkButton>
            {(canEditAccount || canEditProfile) && (
              <Button variant="secondary" size="sm" icon={<Pencil className="size-4" />} onClick={() => setEditing(true)}>
                Edit
              </Button>
            )}
            {canInvite && !user.is_verified && (
              <Button variant="secondary" size="sm" icon={<Mail className="size-4" />} loading={resendInvite.isPending} onClick={() => resendInvite.mutate(user.id)}>
                Resend invite
              </Button>
            )}
            {isAdmin && user.id !== me.id && (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={user.is_blocked ? <ShieldCheck className="size-4" /> : <Ban className="size-4" />}
                  onClick={() =>
                    confirm({
                      title: user.is_blocked ? `Unblock ${user.full_name}?` : `Block ${user.full_name}?`,
                      message: user.is_blocked ? "They'll be able to sign in again." : "They won't be able to sign in until unblocked.",
                      confirmLabel: user.is_blocked ? "Unblock" : "Block",
                      danger: !user.is_blocked,
                      onConfirm: () => update.mutateAsync({ id: user.id, is_blocked: !user.is_blocked }),
                    })
                  }
                >
                  {user.is_blocked ? "Unblock" : "Block"}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                  icon={<Trash2 className="size-4" />}
                  onClick={() =>
                    confirm({
                      title: `Delete ${user.full_name}?`,
                      message: "This permanently removes the account and all of its sessions, tests, notes and fee records. This cannot be undone.",
                      confirmLabel: "Delete permanently",
                      danger: true,
                      onConfirm: async () => {
                        await remove.mutateAsync(user.id);
                        toast.success("Account deleted");
                        navigate(BACK[user.role]);
                      },
                    })
                  }
                >
                  Delete
                </Button>
              </>
            )}
          </div>
        </CardBody>
      </Card>

      {user.role === "STUDENT" && profile && (
        <div className="grid gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader title="Student details" />
            <CardBody>
              <DescriptionList
                items={[
                  { label: "Grade", value: profile.grade },
                  { label: "Board", value: profile.board },
                  { label: "School", value: profile.school },
                  { label: "Monthly fee", value: Number(profile.monthly_fee) ? fmtMoney(profile.monthly_fee) : "" },
                  { label: "Parent / guardian", value: profile.parent_name },
                  { label: "Parent phone", value: profile.parent_phone && <a href={`tel:${profile.parent_phone}`} className="text-brand-600">{profile.parent_phone}</a> },
                  { label: "Parent email", value: profile.parent_email && <a href={`mailto:${profile.parent_email}`} className="text-brand-600">{profile.parent_email}</a> },
                  { label: "Address", value: profile.address },
                  ...(profile.notes ? [{ label: "Internal notes", value: <span className="whitespace-pre-line">{profile.notes}</span> }] : []),
                ]}
              />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Performance" />
            <CardBody className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-3xl font-semibold tabular-nums">{fmtPct(profile.performance_score)}</span>
                <CategoryBadge category={profile.category} />
              </div>
              <ProgressBar value={profile.performance_score === null ? null : Number(profile.performance_score)} tone={profile.category} />
              <div className="flex flex-wrap gap-2 pt-1">
                {me.role !== "SALES" && (
                  <LinkButton to={`/performance/${user.id}`} variant="outline" size="sm" icon={<BarChart3 className="size-4" />}>
                    Full report
                  </LinkButton>
                )}
                {(me.role === "ADMIN" || me.role === "COORDINATOR") && (
                  <LinkButton to={`/fees?student=${user.id}`} variant="outline" size="sm" icon={<Wallet className="size-4" />}>
                    Fees
                  </LinkButton>
                )}
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {user.role === "STUDENT" && <StudentAssignments user={user} canManage={me.role === "ADMIN" || me.role === "SALES"} />}
      {user.role === "TUTOR" && <TutorStudents user={user} canManage={me.role === "ADMIN" || me.role === "SALES"} />}

      <EditUserModal user={user} open={editing} onClose={() => setEditing(false)} accountFields={canEditAccount} profileFields={canEditProfile} />
      {confirmDialog}
    </div>
  );
}

function StudentAssignments({ user, canManage }: { user: User; canManage: boolean }) {
  const { data, isLoading } = useAssignments({ student: user.id });
  const { end } = useAssignmentMutations();
  const [adding, setAdding] = useState(false);
  const [confirm, dialog] = useConfirm();
  return (
    <Card>
      <CardHeader
        title="Tutors"
        description="Tutors can schedule sessions, set tests and share notes with this student."
        action={canManage && <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>Assign tutor</Button>}
      />
      {isLoading ? (
        <Spinner />
      ) : !data?.length ? (
        <EmptyState title="No tutor assigned" description={canManage ? "Assign a tutor so sessions can be scheduled." : undefined} />
      ) : (
        <ul className="divide-y divide-slate-100">
          {data.map((a) => (
            <li key={a.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
              <Avatar name={a.tutor.full_name} src={a.tutor.profile_pic} size="sm" />
              <div className="min-w-0 flex-1">
                <Link to={`/users/${a.tutor.id}`} className="block truncate font-medium hover:text-brand-700">
                  {a.tutor.full_name}
                </Link>
                <p className="truncate text-sm text-slate-500">
                  {a.subject?.name ?? "All subjects"} · since {fmtDate(a.created_at)}
                </p>
              </div>
              {canManage && (
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<X className="size-4" />}
                  onClick={() =>
                    confirm({
                      title: `Remove ${a.tutor.full_name}?`,
                      message: "Past sessions, tests and notes are kept.",
                      confirmLabel: "Remove",
                      danger: true,
                      onConfirm: () => end.mutateAsync(a.id),
                    })
                  }
                >
                  <span className="hidden sm:inline">Remove</span>
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <AssignTutorModal studentId={user.id} open={adding} onClose={() => setAdding(false)} />
      {dialog}
    </Card>
  );
}

function AssignTutorModal({ studentId, open, onClose }: { studentId: number; open: boolean; onClose: () => void }) {
  const { data } = useUsers({ role: "TUTOR", blocked: false, page_size: 200 }, open);
  const { create } = useAssignmentMutations();
  const [tutor, setTutor] = useState("");
  const [subject, setSubject] = useState("");
  useEffect(() => {
    if (open) {
      setTutor("");
      setSubject("");
    }
  }, [open]);
  const subjects = data?.items.find((t) => String(t.id) === tutor)?.subjects ?? [];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Assign a tutor"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!tutor}
            loading={create.isPending}
            onClick={async () => {
              await create.mutateAsync({ student: studentId, tutor: Number(tutor), subject: subject ? Number(subject) : null });
              toast.success("Tutor assigned");
              onClose();
            }}
          >
            Assign
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Select
          label="Tutor"
          value={tutor}
          onChange={(e) => {
            setTutor(e.target.value);
            setSubject("");
          }}
          placeholder="Choose a tutor"
          options={(data?.items ?? []).map((t) => ({ value: t.id, label: t.full_name }))}
        />
        <Select
          label="Subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="All subjects"
          disabled={!subjects.length}
          options={subjects.map((s) => ({ value: s.id, label: s.name }))}
        />
      </div>
    </Modal>
  );
}

function TutorStudents({ user, canManage }: { user: User; canManage: boolean }) {
  const { data, isLoading } = useAssignments({ tutor: user.id });
  const { end } = useAssignmentMutations();
  const [confirm, dialog] = useConfirm();
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader title="Students" description={`${data?.length ?? 0} active assignments`} />
        {isLoading ? (
          <Spinner />
        ) : !data?.length ? (
          <EmptyState title="No students yet" description="Assign this tutor from a student's page." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <Avatar name={a.student.full_name} src={a.student.profile_pic} size="sm" />
                <div className="min-w-0 flex-1">
                  <Link to={`/users/${a.student.id}`} className="block truncate font-medium hover:text-brand-700">
                    {a.student.full_name}
                  </Link>
                  <p className="truncate text-sm text-slate-500">{a.subject?.name ?? "All subjects"}</p>
                </div>
                {canManage && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Remove assignment"
                    onClick={() =>
                      confirm({ title: `Unassign ${a.student.full_name}?`, confirmLabel: "Unassign", danger: true, onConfirm: () => end.mutateAsync(a.id) })
                    }
                  >
                    <X className="size-4" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card>
        <CardHeader title="Subjects" />
        <CardBody>
          {user.subjects.length ? (
            <div className="flex flex-wrap gap-2">
              {user.subjects.map((s) => (
                <Badge key={s.id} tone="brand">
                  {s.name}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">The tutor can add subjects from their profile.</p>
          )}
        </CardBody>
      </Card>
      {dialog}
    </div>
  );
}

const editSchema = z.object({
  first_name: z.string().trim().min(1, "Required").max(100),
  last_name: z.string().trim().max(100),
  phone_number: z.string().trim().max(20),
  student_profile: studentProfileSchema,
});
type EditValues = z.infer<typeof editSchema>;

function EditUserModal({ user, open, onClose, accountFields, profileFields }: { user: User; open: boolean; onClose: () => void; accountFields: boolean; profileFields: boolean }) {
  const { update } = useUserMutations();
  const values = (): EditValues => ({
    first_name: user.first_name,
    last_name: user.last_name,
    phone_number: user.phone_number ?? "",
    student_profile: profileToValues(user.student_profile),
  });
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<EditValues>({ resolver: zodResolver(editSchema), defaultValues: values() });
  useEffect(() => {
    if (open) reset(values());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, user]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={`Edit ${user.full_name}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="edit-user" loading={isSubmitting}>
            Save changes
          </Button>
        </>
      }
    >
      <form
        id="edit-user"
        className="space-y-6"
        noValidate
        onSubmit={handleSubmit(async (v) => {
          try {
            await update.mutateAsync({
              id: user.id,
              ...(accountFields ? { first_name: v.first_name, last_name: v.last_name, phone_number: v.phone_number || null } : {}),
              ...(profileFields ? { student_profile: valuesToProfile(v.student_profile) } : {}),
            });
            toast.success("Saved");
            onClose();
          } catch (e) {
            for (const [field, messages] of Object.entries(toApiError(e).fieldErrors)) setError(field as keyof EditValues, { message: messages.join(" ") });
          }
        })}
      >
        {accountFields && (
          <section className="grid gap-4 sm:grid-cols-2">
            <Input label="First name" error={errors.first_name?.message} {...register("first_name")} />
            <Input label="Last name" error={errors.last_name?.message} {...register("last_name")} />
            <Input label="Phone" type="tel" containerClassName="sm:col-span-2" error={errors.phone_number?.message} {...register("phone_number")} />
          </section>
        )}
        {profileFields && <StudentProfileFields register={register} errors={errors.student_profile} />}
      </form>
    </Modal>
  );
}
