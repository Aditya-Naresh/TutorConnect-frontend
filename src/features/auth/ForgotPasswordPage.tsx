import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, MailCheck } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router";
import { z } from "zod";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Form";
import { api, errorMessage } from "@/lib/api";

const schema = z.object({ email: z.email("Enter a valid email") });

export function ForgotPasswordPage() {
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });

  if (sent) {
    return (
      <div className="text-center">
        <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-emerald-50">
          <MailCheck className="size-6 text-emerald-600" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight">Check your email</h1>
        <p className="mt-2 text-sm text-slate-500">If an account exists for {sent}, we've sent a link to reset your password.</p>
        <Link to="/login" className="mt-6 inline-flex items-center gap-1 text-sm font-medium text-brand-600">
          <ArrowLeft className="size-4" /> Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">Reset your password</h1>
      <p className="mt-1 text-sm text-slate-500">Enter your email and we'll send you a reset link.</p>
      <form
        className="mt-8 space-y-4"
        noValidate
        onSubmit={handleSubmit(async ({ email }) => {
          setError(null);
          try {
            await api.post("/accounts/forgot-password/", { email });
            setSent(email);
          } catch (e) {
            setError(errorMessage(e));
          }
        })}
      >
        {error && <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}
        <Input label="Email" type="email" autoComplete="email" autoFocus error={errors.email?.message} {...register("email")} />
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
          Send reset link
        </Button>
      </form>
      <Link to="/login" className="mt-6 inline-flex items-center gap-1 text-sm font-medium text-brand-600">
        <ArrowLeft className="size-4" /> Back to sign in
      </Link>
    </div>
  );
}
