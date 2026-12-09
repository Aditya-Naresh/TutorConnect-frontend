import { zodResolver } from "@hookform/resolvers/zod";
import { Download, Eye, EyeOff, Smartphone } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router";
import { toast } from "sonner";
import { z } from "zod";
import { Button, buttonClass } from "@/components/ui/Button";
import { Input } from "@/components/ui/Form";
import { api, toApiError } from "@/lib/api";
import { ANDROID_APK_URL } from "@/lib/env";
import type { LoginResponse } from "@/lib/types";
import { useAuth } from "@/store/auth";

const schema = z.object({
  email: z.email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
});
type Values = z.infer<typeof schema>;

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const setSession = useAuth((s) => s.setSession);
  const [show, setShow] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: Values) => {
    setFormError(null);
    try {
      const session = await api.post<LoginResponse>("/accounts/login/", values);
      setSession(session);
      toast.success(`Welcome back, ${session.user.first_name}!`);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from && from !== "/login" ? from : "/", { replace: true });
    } catch (error) {
      setFormError(toApiError(error).message);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">Sign in</h1>
      <p className="mt-1 text-sm text-slate-500">Use the email and password from your invite.</p>
      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-4" noValidate>
        {formError && <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-200">{formError}</div>}
        <Input label="Email" type="email" autoComplete="email" autoFocus error={errors.email?.message} {...register("email")} />
        <div className="relative">
          <Input label="Password" type={show ? "text" : "password"} autoComplete="current-password" error={errors.password?.message} className="pr-10" {...register("password")} />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="absolute top-8 right-2 rounded p-1 text-slate-400 hover:text-slate-600"
            aria-label={show ? "Hide password" : "Show password"}
          >
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-sm font-medium text-brand-600 hover:text-brand-700">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
          Sign in
        </Button>
      </form>
      <p className="mt-8 text-center text-sm text-slate-500">
        Don't have an account? Accounts are created by your centre's admin or sales team.
      </p>
      <div className="mt-6 flex items-center gap-3 rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
        <Smartphone className="size-5 shrink-0 text-brand-600" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-slate-900">Get the Android app</p>
          <p className="text-xs text-slate-500">Android only. Download the APK on your phone and allow installs from your browser when asked.</p>
        </div>
        <a href={ANDROID_APK_URL} download rel="noopener" className={buttonClass("outline", "sm")}>
          <Download className="size-4" aria-hidden />
          APK
        </a>
      </div>
    </div>
  );
}
