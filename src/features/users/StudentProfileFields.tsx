import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { z } from "zod";
import { Input, Textarea } from "@/components/ui/Form";
import type { StudentProfile, StudentProfileInput } from "@/lib/types";

export const studentProfileSchema = z.object({
  grade: z.string().max(20),
  school: z.string().max(150),
  board: z.string().max(50),
  parent_name: z.string().max(150),
  parent_phone: z.string().max(20),
  parent_email: z.union([z.literal(""), z.email("Enter a valid email")]),
  address: z.string(),
  monthly_fee: z.string().regex(/^\d*(\.\d{0,2})?$/, "Enter an amount"),
  notes: z.string(),
});
export type StudentProfileValues = z.infer<typeof studentProfileSchema>;

export const emptyProfile: StudentProfileValues = {
  grade: "",
  school: "",
  board: "",
  parent_name: "",
  parent_phone: "",
  parent_email: "",
  address: "",
  monthly_fee: "",
  notes: "",
};

export function profileToValues(p: StudentProfile | null | undefined): StudentProfileValues {
  if (!p) return emptyProfile;
  return {
    grade: p.grade,
    school: p.school,
    board: p.board,
    parent_name: p.parent_name,
    parent_phone: p.parent_phone,
    parent_email: p.parent_email ?? "",
    address: p.address,
    monthly_fee: p.monthly_fee && Number(p.monthly_fee) ? String(Number(p.monthly_fee)) : "",
    notes: p.notes,
  };
}

/** The API rejects an empty string for parent_email and expects a numeric fee. */
export function valuesToProfile(v: StudentProfileValues): StudentProfileInput {
  return {
    ...v,
    parent_email: (v.parent_email || null) as unknown as string,
    monthly_fee: v.monthly_fee || "0",
  };
}

type Prefixed = { student_profile: StudentProfileValues };

export function StudentProfileFields<T extends Prefixed>({
  register,
  errors,
}: {
  register: UseFormRegister<T>;
  errors?: FieldErrors<StudentProfileValues>;
}) {
  // Narrow the generic register to the nested profile fields.
  const r = register as unknown as UseFormRegister<Prefixed>;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Input label="Grade / class" placeholder="e.g. 10" error={errors?.grade?.message} {...r("student_profile.grade")} />
      <Input label="Board" placeholder="CBSE, ICSE, State…" error={errors?.board?.message} {...r("student_profile.board")} />
      <Input label="School" containerClassName="sm:col-span-2" error={errors?.school?.message} {...r("student_profile.school")} />
      <Input label="Parent / guardian name" error={errors?.parent_name?.message} {...r("student_profile.parent_name")} />
      <Input label="Parent phone" type="tel" error={errors?.parent_phone?.message} {...r("student_profile.parent_phone")} />
      <Input label="Parent email" type="email" error={errors?.parent_email?.message} {...r("student_profile.parent_email")} />
      <Input label="Monthly fee (₹)" inputMode="decimal" placeholder="0" error={errors?.monthly_fee?.message} {...r("student_profile.monthly_fee")} />
      <Textarea label="Address" rows={2} containerClassName="sm:col-span-2" {...r("student_profile.address")} />
      <Textarea label="Internal notes" rows={2} containerClassName="sm:col-span-2" hint="Visible to staff only" {...r("student_profile.notes")} />
    </div>
  );
}
