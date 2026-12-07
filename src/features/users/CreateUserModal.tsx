import { zodResolver } from "@hookform/resolvers/zod";
import { MailPlus } from "lucide-react";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/Button";
import { Checkbox, Field, Input, Select } from "@/components/ui/Form";
import { Modal } from "@/components/ui/Modal";
import { toApiError } from "@/lib/api";
import { ROLE_LABEL } from "@/lib/format";
import { useUserMutations } from "@/lib/queries";
import type { ID, Role } from "@/lib/types";
import { useMe } from "@/store/auth";
import { emptyProfile, StudentProfileFields, studentProfileSchema, valuesToProfile } from "./StudentProfileFields";
import { TutorPicker } from "./TutorPicker";

const CREATABLE: Partial<Record<Role, Role[]>> = {
  ADMIN: ["STUDENT", "TUTOR", "SALES", "COORDINATOR", "ADMIN"],
  SALES: ["STUDENT"],
};

export const canCreateUsers = (role: Role) => !!CREATABLE[role]?.length;

const schema = z
  .object({
    role: z.enum(["ADMIN", "SALES", "TUTOR", "COORDINATOR", "STUDENT"]),
    first_name: z.string().trim().min(1, "Required").max(100),
    last_name: z.string().trim().max(100),
    email: z.email("Enter a valid email"),
    phone_number: z.string().trim().max(20),
    send_invite: z.boolean(),
    password: z.string(),
    student_profile: studentProfileSchema,
    tutor_ids: z.array(z.number()),
    subjects: z.string(),
  })
  .refine((v) => v.send_invite || v.password.length >= 8, { path: ["password"], message: "At least 8 characters" });
type Values = z.infer<typeof schema>;

export function CreateUserModal({ open, onClose, defaultRole }: { open: boolean; onClose: () => void; defaultRole?: Role }) {
  const me = useMe();
  const navigate = useNavigate();
  const roles = CREATABLE[me.role] ?? [];
  const { create } = useUserMutations();
  const initial = (): Values => ({
    role: defaultRole && roles.includes(defaultRole) ? defaultRole : roles[0] ?? "STUDENT",
    first_name: "",
    last_name: "",
    email: "",
    phone_number: "",
    send_invite: true,
    password: "",
    student_profile: emptyProfile,
    tutor_ids: [],
    subjects: "",
  });
  const {
    register,
    handleSubmit,
    watch,
    control,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: initial() });

  useEffect(() => {
    if (open) reset(initial());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultRole]);

  const role = watch("role");
  const sendInvite = watch("send_invite");

  const onSubmit = async (v: Values) => {
    try {
      const user = await create.mutateAsync({
        role: v.role,
        first_name: v.first_name,
        last_name: v.last_name,
        email: v.email,
        phone_number: v.phone_number || null,
        password: v.send_invite ? null : v.password,
        student_profile: v.role === "STUDENT" ? valuesToProfile(v.student_profile) : null,
        tutor_ids: v.role === "STUDENT" ? (v.tutor_ids as ID[]) : [],
        subjects:
          v.role === "TUTOR"
            ? v.subjects
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)
            : [],
      });
      toast.success(v.send_invite ? `Account created. Invite sent to ${user.email}.` : "Account created.");
      onClose();
      navigate(`/users/${user.id}`);
    } catch (e) {
      const err = toApiError(e);
      for (const [field, messages] of Object.entries(err.fieldErrors)) {
        setError(field as keyof Values, { message: messages.join(" ") });
      }
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={`New ${roles.length === 1 ? ROLE_LABEL[roles[0]!].toLowerCase() : "account"}`}
      description="They'll get an email with a link to set their password."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="create-user" loading={isSubmitting} icon={<MailPlus className="size-4" />}>
            Create {sendInvite ? "& send invite" : "account"}
          </Button>
        </>
      }
    >
      <form id="create-user" onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
        <section className="grid gap-4 sm:grid-cols-2">
          {roles.length > 1 && (
            <Select
              label="Role"
              containerClassName="sm:col-span-2"
              options={roles.map((r) => ({ value: r, label: ROLE_LABEL[r] }))}
              {...register("role")}
            />
          )}
          <Input label="First name" required error={errors.first_name?.message} {...register("first_name")} />
          <Input label="Last name" error={errors.last_name?.message} {...register("last_name")} />
          <Input label="Email" type="email" required error={errors.email?.message} {...register("email")} />
          <Input label="Phone" type="tel" error={errors.phone_number?.message} {...register("phone_number")} />
        </section>

        {role === "TUTOR" && (
          <Input label="Subjects taught" placeholder="Maths, Physics" hint="Separate with commas" {...register("subjects")} />
        )}

        {role === "STUDENT" && (
          <>
            <section>
              <h3 className="mb-3 text-sm font-semibold text-slate-900">Student details</h3>
              <StudentProfileFields register={register} errors={errors.student_profile} />
            </section>
            <section>
              <Field label="Assign tutors" hint="You can change this later.">
                {() => <Controller control={control} name="tutor_ids" render={({ field }) => <TutorPicker value={field.value} onChange={field.onChange} />} />}
              </Field>
            </section>
          </>
        )}

        <section className="space-y-3 rounded-lg bg-slate-50 p-3">
          <Checkbox label="Email an invite link" description="Recommended. They choose their own password." {...register("send_invite")} />
          {!sendInvite && <Input label="Temporary password" type="text" autoComplete="off" error={errors.password?.message} {...register("password")} />}
        </section>
      </form>
    </Modal>
  );
}
