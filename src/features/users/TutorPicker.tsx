import { Check } from "lucide-react";
import { useState } from "react";
import { Avatar, Spinner } from "@/components/ui/Display";
import { SearchInput } from "@/components/ui/DataTable";
import { useUsers } from "@/lib/queries";
import type { ID } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Searchable multi-select list of tutors. */
export function TutorPicker({ value, onChange, exclude = [] }: { value: ID[]; onChange: (ids: ID[]) => void; exclude?: ID[] }) {
  const [search, setSearch] = useState("");
  const { data, isLoading } = useUsers({ role: "TUTOR", search, blocked: false, page_size: 100 });
  const tutors = (data?.items ?? []).filter((t) => !exclude.includes(t.id));
  const toggle = (id: ID) => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);

  return (
    <div className="space-y-2">
      <SearchInput value={search} onChange={setSearch} placeholder="Search tutors…" />
      <div className="max-h-56 overflow-y-auto rounded-lg ring-1 ring-slate-200">
        {isLoading ? (
          <Spinner className="py-6" />
        ) : tutors.length === 0 ? (
          <p className="px-3 py-4 text-center text-sm text-slate-500">No tutors found.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {tutors.map((t) => {
              const selected = value.includes(t.id);
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => toggle(t.id)}
                    className={cn("flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-slate-50", selected && "bg-brand-50/60")}
                    aria-pressed={selected}
                  >
                    <Avatar name={t.full_name} src={t.profile_pic} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{t.full_name}</span>
                      <span className="block truncate text-xs text-slate-500">{t.subjects.map((s) => s.name).join(", ") || t.email}</span>
                    </span>
                    <span className={cn("flex size-5 items-center justify-center rounded border", selected ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300")}>
                      {selected && <Check className="size-3.5" />}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
