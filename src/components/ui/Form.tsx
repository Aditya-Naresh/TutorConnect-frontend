import { Upload, X } from "lucide-react";
import { forwardRef, useId, useRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const control =
  "block w-full rounded-lg border-0 bg-white px-3 py-2 text-slate-900 shadow-sm ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-inset focus:ring-brand-500 disabled:bg-slate-50 disabled:text-slate-500 aria-invalid:ring-rose-400";

interface FieldProps {
  label?: ReactNode;
  error?: string;
  hint?: ReactNode;
  required?: boolean;
  className?: string;
  children: (id: string) => ReactNode;
}

export function Field({ label, error, hint, required, className, children }: FieldProps) {
  const id = useId();
  return (
    <div className={cn("space-y-1.5", className)}>
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-slate-700">
          {label}
          {required && <span className="text-rose-500"> *</span>}
        </label>
      )}
      {children(id)}
      {error ? <p className="text-sm text-rose-600">{error}</p> : hint ? <p className="text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & { label?: ReactNode; error?: string; hint?: ReactNode; containerClassName?: string };

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, hint, className, containerClassName, required, ...props },
  ref,
) {
  return (
    <Field label={label} error={error} hint={hint} required={required} className={containerClassName}>
      {(id) => <input ref={ref} id={id} aria-invalid={!!error} required={required} className={cn(control, "h-10", className)} {...props} />}
    </Field>
  );
});

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: ReactNode; error?: string; hint?: ReactNode; containerClassName?: string };

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, error, hint, className, containerClassName, rows = 4, ...props },
  ref,
) {
  return (
    <Field label={label} error={error} hint={hint} required={props.required} className={containerClassName}>
      {(id) => <textarea ref={ref} id={id} rows={rows} aria-invalid={!!error} className={cn(control, className)} {...props} />}
    </Field>
  );
});

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label?: ReactNode;
  error?: string;
  hint?: ReactNode;
  containerClassName?: string;
  options: { value: string | number; label: string }[];
  placeholder?: string;
};

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, error, hint, className, containerClassName, options, placeholder, ...props },
  ref,
) {
  return (
    <Field label={label} error={error} hint={hint} required={props.required} className={containerClassName}>
      {(id) => (
        <select ref={ref} id={id} aria-invalid={!!error} className={cn(control, "h-10 pr-8", className)} {...props}>
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
});

export function Checkbox({ label, description, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode; description?: ReactNode }) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <input id={id} type="checkbox" className="mt-0.5 size-4 rounded border-slate-300 text-brand-600 accent-brand-600" {...props} />
      <label htmlFor={id} className="text-sm">
        <span className="font-medium text-slate-700">{label}</span>
        {description && <span className="block text-slate-500">{description}</span>}
      </label>
    </div>
  );
}

interface FileInputProps {
  label?: string;
  accept?: string;
  file: File | null;
  onChange: (file: File | null) => void;
  error?: string;
  hint?: string;
  required?: boolean;
}

export function FileInput({ label, accept, file, onChange, error, hint, required }: FileInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <Field label={label} error={error} hint={hint} required={required}>
      {(id) => (
        <div
          className={cn(
            "flex items-center gap-3 rounded-lg border border-dashed px-3 py-3",
            error ? "border-rose-400" : "border-slate-300",
          )}
        >
          <Upload className="size-5 shrink-0 text-slate-400" aria-hidden />
          <div className="min-w-0 flex-1 text-sm">
            {file ? (
              <span className="block truncate font-medium text-slate-700">{file.name}</span>
            ) : (
              <label htmlFor={id} className="cursor-pointer font-medium text-brand-600 hover:text-brand-700">
                Choose a file
              </label>
            )}
          </div>
          {file && (
            <button
              type="button"
              onClick={() => {
                onChange(null);
                if (inputRef.current) inputRef.current.value = "";
              }}
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Remove file"
            >
              <X className="size-4" />
            </button>
          )}
          <input
            ref={inputRef}
            id={id}
            type="file"
            accept={accept}
            className="sr-only"
            onChange={(e) => onChange(e.target.files?.[0] ?? null)}
          />
        </div>
      )}
    </Field>
  );
}
