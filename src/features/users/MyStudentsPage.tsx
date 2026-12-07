import { BarChart3, CalendarPlus, ClipboardCheck, GraduationCap, MessageSquare } from "lucide-react";
import { useMemo, useState } from "react";
import { LinkButton } from "@/components/ui/Button";
import { SearchInput } from "@/components/ui/DataTable";
import { Avatar, Card, CategoryBadge, EmptyState, ErrorState, PageHeader, ProgressBar, Spinner, Tabs } from "@/components/ui/Display";
import { CATEGORY_LABEL, fmtPct } from "@/lib/format";
import { useMyStudents } from "@/lib/queries";
import { CATEGORIES, type Category } from "@/lib/types";

export function MyStudentsPage() {
  const { data, isLoading, error, refetch } = useMyStudents();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<Category | "ALL">("ALL");

  const students = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data ?? []).filter(
      (s) => (category === "ALL" || s.category === category) && (!q || s.full_name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q)),
    );
  }, [data, search, category]);

  const counts = useMemo(() => Object.fromEntries(CATEGORIES.map((c) => [c, (data ?? []).filter((s) => s.category === c).length])), [data]);

  return (
    <>
      <PageHeader title="My students" description="Students assigned to you by the centre" />
      <div className="mb-4 space-y-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Search students" className="sm:max-w-xs" />
        <Tabs
          value={category}
          onChange={setCategory}
          tabs={[
            { value: "ALL", label: "All", count: data?.length ?? 0 },
            ...CATEGORIES.filter((c) => counts[c]).map((c) => ({ value: c, label: CATEGORY_LABEL[c], count: counts[c] })),
          ]}
        />
      </div>
      {isLoading ? (
        <Spinner />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !students.length ? (
        <Card>
          <EmptyState icon={GraduationCap} title={data?.length ? "No students match" : "No students assigned yet"} description={data?.length ? undefined : "Your admin or sales team assigns students to you."} />
        </Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {students.map((s) => (
            <li key={s.id}>
              <Card className="flex h-full flex-col p-4">
                <div className="flex items-start gap-3">
                  <Avatar name={s.full_name} src={s.profile_pic} size="lg" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{s.full_name}</p>
                    <p className="truncate text-sm text-slate-500">
                      {[s.grade && `Grade ${s.grade}`, s.subjects.join(", ")].filter(Boolean).join(" · ") || s.email}
                    </p>
                  </div>
                  <CategoryBadge category={s.category} />
                </div>
                <div className="mt-4 flex items-center gap-3">
                  <ProgressBar value={s.performance_score} tone={s.category} />
                  <span className="w-12 text-right text-sm font-medium tabular-nums">{fmtPct(s.performance_score)}</span>
                </div>
                <div className="mt-4 grid grid-cols-4 gap-1 border-t border-slate-100 pt-3">
                  {[
                    { to: `/sessions?new=1&student=${s.id}`, icon: CalendarPlus, label: "Session" },
                    { to: `/tests/new?student=${s.id}`, icon: ClipboardCheck, label: "Test" },
                    { to: `/performance/${s.id}`, icon: BarChart3, label: "Report" },
                    { to: `/chat/${s.id}`, icon: MessageSquare, label: "Chat" },
                  ].map(({ to, icon: Icon, label }) => (
                    <LinkButton key={label} to={to} variant="ghost" size="sm" className="h-auto flex-col gap-1 py-2 text-xs">
                      <Icon className="size-4" />
                      {label}
                    </LinkButton>
                  ))}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
