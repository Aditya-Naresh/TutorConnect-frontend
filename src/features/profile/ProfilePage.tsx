import { zodResolver } from "@hookform/resolvers/zod";
import { Award, Camera, Download, Plus, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/Button";
import { Avatar, Badge, Card, CardBody, CardHeader, DescriptionList, EmptyState, PageHeader } from "@/components/ui/Display";
import { FileInput, Input } from "@/components/ui/Form";
import { Modal, useConfirm } from "@/components/ui/Modal";
import { passwordRule } from "@/features/auth/SetPasswordPage";
import { toApiError } from "@/lib/api";
import { fmtDate, fmtMoney, ROLE_LABEL } from "@/lib/format";
import { useCertificateMutations, useCertificates, useChangePassword, useMeQuery, useSubjectMutations, useSubjects, useUpdateMe } from "@/lib/queries";
import { useAuth, useMe } from "@/store/auth";

export function ProfilePage() {
  const me = useMe();
  const setUser = useAuth((s) => s.setUser);
  const { data: fresh } = useMeQuery();
  // Keep the persisted user in sync with the server copy.
  useEffect(() => {
    if (fresh) setUser(fresh);
  }, [fresh, setUser]);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <PageHeader title="Profile" description="Your account details and password" />
      <DetailsCard />
      {me.role === "STUDENT" && me.student_profile && (
        <Card>
          <CardHeader title="Enrolment" description="Managed by the centre. Contact your coordinator to change these details." />
          <CardBody>
            <DescriptionList
              items={[
                { label: "Grade", value: me.student_profile.grade },
                { label: "School", value: me.student_profile.school },
                { label: "Board", value: me.student_profile.board },
                { label: "Monthly fee", value: Number(me.student_profile.monthly_fee) ? fmtMoney(me.student_profile.monthly_fee) : "" },
                { label: "Parent / guardian", value: me.student_profile.parent_name },
                { label: "Parent phone", value: me.student_profile.parent_phone },
              ]}
            />
          </CardBody>
        </Card>
      )}
      {me.role === "TUTOR" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <SubjectsCard />
          <CertificatesCard />
        </div>
      )}
      <PasswordCard />
    </div>
  );
}

const detailsSchema = z.object({
  first_name: z.string().trim().min(1, "Required").max(100),
  last_name: z.string().trim().max(100),
  phone_number: z.string().trim().max(20),
});
type Details = z.infer<typeof detailsSchema>;

function DetailsCard() {
  const me = useMe();
  const setUser = useAuth((s) => s.setUser);
  const update = useUpdateMe();
  const fileRef = useRef<HTMLInputElement>(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<Details>({ resolver: zodResolver(detailsSchema), defaultValues: { first_name: me.first_name, last_name: me.last_name, phone_number: me.phone_number ?? "" } });

  const save = async (values: Partial<Details> & { profile_pic?: File; remove_profile_pic?: boolean }) => {
    try {
      const user = await update.mutateAsync(values);
      setUser(user);
      reset({ first_name: user.first_name, last_name: user.last_name, phone_number: user.phone_number ?? "" });
      toast.success("Profile updated");
    } catch (e) {
      for (const [field, messages] of Object.entries(toApiError(e).fieldErrors)) setError(field as keyof Details, { message: messages.join(" ") });
    }
  };

  return (
    <Card>
      <CardBody className="flex flex-col gap-6 sm:flex-row">
        <div className="flex flex-col items-center gap-2 sm:w-40">
          <div className="relative">
            <Avatar name={me.full_name} src={me.profile_pic} size="xl" className="size-24 text-3xl" />
            <button
              onClick={() => fileRef.current?.click()}
              className="absolute right-0 bottom-0 rounded-full bg-white p-2 shadow ring-1 ring-slate-200 hover:bg-slate-50"
              aria-label="Change photo"
            >
              <Camera className="size-4" />
            </button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              if (f.size > 5 * 1024 * 1024) toast.error("Photos must be under 5 MB");
              else void save({ profile_pic: f });
              e.target.value = "";
            }}
          />
          {me.profile_pic && (
            <button onClick={() => save({ remove_profile_pic: true })} className="text-xs font-medium text-slate-500 hover:text-rose-600">
              Remove photo
            </button>
          )}
          <Badge tone="violet">{ROLE_LABEL[me.role]}</Badge>
        </div>
        <form onSubmit={handleSubmit((v) => save({ ...v }))} className="grid flex-1 gap-4 sm:grid-cols-2" noValidate>
          <Input label="First name" error={errors.first_name?.message} {...register("first_name")} />
          <Input label="Last name" error={errors.last_name?.message} {...register("last_name")} />
          <Input label="Email" value={me.email} disabled hint="Contact an admin to change your email." />
          <Input label="Phone" type="tel" error={errors.phone_number?.message} {...register("phone_number")} />
          <div className="flex items-center justify-between gap-3 sm:col-span-2">
            <p className="text-xs text-slate-500">Member since {fmtDate(me.date_joined)}</p>
            <Button type="submit" disabled={!isDirty} loading={isSubmitting}>
              Save
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}

const passwordSchema = z
  .object({ current_password: z.string().min(1, "Required"), new_password: passwordRule, confirm: z.string() })
  .refine((v) => v.new_password === v.confirm, { path: ["confirm"], message: "Passwords don't match" });
type PasswordValues = z.infer<typeof passwordSchema>;

function PasswordCard() {
  const change = useChangePassword();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<PasswordValues>({ resolver: zodResolver(passwordSchema) });
  return (
    <Card>
      <CardHeader title="Change password" />
      <CardBody>
        <form
          noValidate
          className="grid gap-4 sm:grid-cols-3"
          onSubmit={handleSubmit(async (v) => {
            try {
              await change.mutateAsync({ current_password: v.current_password, new_password: v.new_password });
              reset({ current_password: "", new_password: "", confirm: "" });
              toast.success("Password updated");
            } catch (e) {
              for (const [field, messages] of Object.entries(toApiError(e).fieldErrors)) setError(field as keyof PasswordValues, { message: messages.join(" ") });
            }
          })}
        >
          <Input label="Current password" type="password" autoComplete="current-password" error={errors.current_password?.message} {...register("current_password")} />
          <Input label="New password" type="password" autoComplete="new-password" error={errors.new_password?.message} {...register("new_password")} />
          <Input label="Confirm new password" type="password" autoComplete="new-password" error={errors.confirm?.message} {...register("confirm")} />
          <div className="sm:col-span-3 sm:text-right">
            <Button type="submit" loading={isSubmitting}>
              Update password
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}

function SubjectsCard() {
  const { data } = useSubjects();
  const { create, remove } = useSubjectMutations();
  const [name, setName] = useState("");
  const [confirm, dialog] = useConfirm();
  return (
    <Card>
      <CardHeader title="Subjects you teach" description="Used when scheduling sessions" />
      <CardBody className="space-y-3">
        <form
          className="flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!name.trim()) return;
            await create.mutateAsync(name.trim());
            setName("");
          }}
        >
          <Input aria-label="Subject name" placeholder="e.g. Chemistry" value={name} onChange={(e) => setName(e.target.value)} containerClassName="flex-1" />
          <Button type="submit" variant="secondary" icon={<Plus className="size-4" />} loading={create.isPending}>
            Add
          </Button>
        </form>
        <div className="flex flex-wrap gap-2">
          {data?.length ? (
            data.map((s) => (
              <span key={s.id} className="inline-flex items-center gap-1 rounded-full bg-brand-50 py-1 pr-1.5 pl-3 text-sm text-brand-700 ring-1 ring-brand-200 ring-inset">
                {s.name}
                <button
                  onClick={() => confirm({ title: `Remove ${s.name}?`, message: "Past sessions keep their subject.", confirmLabel: "Remove", danger: true, onConfirm: () => remove.mutateAsync(s.id) })}
                  className="rounded-full p-0.5 hover:bg-brand-100"
                  aria-label={`Remove ${s.name}`}
                >
                  <X className="size-3.5" />
                </button>
              </span>
            ))
          ) : (
            <p className="text-sm text-slate-500">No subjects yet.</p>
          )}
        </div>
      </CardBody>
      {dialog}
    </Card>
  );
}

function CertificatesCard() {
  const { data } = useCertificates();
  const { upload, remove } = useCertificateMutations();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [confirm, dialog] = useConfirm();
  return (
    <Card>
      <CardHeader
        title="Certificates"
        action={
          <Button size="sm" variant="secondary" icon={<Plus className="size-4" />} onClick={() => setOpen(true)}>
            Upload
          </Button>
        }
      />
      {!data?.length ? (
        <EmptyState icon={Award} title="No certificates" className="py-8" />
      ) : (
        <ul className="divide-y divide-slate-100">
          {data.map((c) => (
            <li key={c.id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
              <Award className="size-4 shrink-0 text-slate-400" />
              <span className="min-w-0 flex-1 truncate text-sm">{c.title}</span>
              {c.file && (
                <a href={c.file} target="_blank" rel="noreferrer noopener" className="rounded p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Open">
                  <Download className="size-4" />
                </a>
              )}
              <button
                onClick={() => confirm({ title: `Delete ${c.title}?`, confirmLabel: "Delete", danger: true, onConfirm: () => remove.mutateAsync(c.id) })}
                className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                aria-label="Delete"
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        size="sm"
        title="Upload certificate"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!title.trim() || !file}
              loading={upload.isPending}
              onClick={async () => {
                await upload.mutateAsync({ title: title.trim(), file: file! });
                setOpen(false);
                setTitle("");
                setFile(null);
              }}
            >
              Upload
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="B.Ed, Subject certification…" />
          <FileInput label="File" accept="image/*,application/pdf" file={file} onChange={setFile} />
        </div>
      </Modal>
      {dialog}
    </Card>
  );
}
