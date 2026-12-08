import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useParams } from "react-router";
import { z } from "zod";
import { LinkButton, Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Form";
import { api, toApiError } from "@/lib/api";
import { useAuth } from "@/store/auth";

export const passwordRule = z
  .string()
  .min(8, "At least 8 characters")
  .regex(/[A-Za-z]/, "Include a letter")
  .regex(/\d/, "Include a number");

const schema = z
  .object({ password: passwordRule, confirm_password: z.string() })
  .refine((v) => v.password === v.confirm_password, { path: ["confirm_password"], message: "Passwords don't match" });
type Values = z.infer<typeof schema>;

export function SetPasswordPage({ mode }: { mode: "invite" | "reset" }) {
  const { uid = "", token = "" } = useParams();
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const signedIn = useAuth((s) => !!s.user);
  const clear = useAuth((s) => s.clear);
  const {
    register,
    handleSubmit,
    setError: setFieldError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: Values) => {
    setError(null);
    try {
      await api.post("/accounts/set-password/", { uidb64: uid, token, ...values });
      if (signedIn) clear(); // a different account may be signed in on this device
      setDone(true);
    } catch (e) {
      const err = toApiError(e);
      if (err.fieldErrors.password) setFieldError("password", { message: err.fieldErrors.password.join(" ") });
      else setError(err.message);
    }
  };

  if (done) {
    return (
      <div className="text-center">
        <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-emerald-50">
          <CheckCircle2 className="size-6 text-emerald-600" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight">You're all set</h1>
        <p className="mt-2 text-sm text-slate-500">Your password has been saved. Sign in to continue.</p>
        <LinkButton to="/login" size="lg" className="mt-6 w-full">
          Sign in
        </LinkButton>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">{mode === "invite" ? "Welcome! Create your password" : "Choose a new password"}</h1>
      <p className="mt-1 text-sm text-slate-500">Use at least 8 characters with letters and numbers.</p>
      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-4" noValidate>
        {error && <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-200">{error}</div>}
        <Input label="New password" type="password" autoComplete="new-password" autoFocus error={errors.password?.message} {...register("password")} />
        <Input label="Confirm password" type="password" autoComplete="new-password" error={errors.confirm_password?.message} {...register("confirm_password")} />
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
          Save password
        </Button>
      </form>
    </div>
  );
}
