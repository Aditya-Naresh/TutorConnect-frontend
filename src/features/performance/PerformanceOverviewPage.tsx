import { BarChart3 } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { DataTable, SearchInput, type Column } from "@/components/ui/DataTable";
import { Card, CATEGORY_TONE, CategoryBadge, EmptyState, ErrorState, PageHeader, ProgressBar, Spinner } from "@/components/ui/Display";
import { CATEGORY_HINT, CATEGORY_LABEL, fmtPct, fromNow } from "@/lib/format";
import { usePerformanceOverview } from "@/lib/queries";
import { CATEGORIES, type Category, type StudentPerformanceRow } from "@/lib/types";
import { cn } from "@/lib/utils";

const RING: Record<string, string> = {
  green: "ring-emerald-500 bg-emerald-50",
  blue: "ring-sky-500 bg-sky-50",
  amber: "ring-amber-500 bg-amber-50",
  red: "ring-rose-500 bg-rose-50",
  slate: "ring-slate-400 bg-slate-50",
};

export function PerformanceOverviewPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const category = (params.get("category") ?? "") as Category | "";
  const [search, setSearch] = useState("");
  // Fetch everyone once for the counts; filter locally.
  const { data, isLoading, error, refetch } = usePerformanceOverview({ search: search || undefined });

  const counts = useMemo(() => Object.fromEntries(CATEGORIES.map((c) => [c, (data ?? []).filter((s) => s.category === c).length])) as Record<Category, number>, [data]);
  const rows = useMemo(() => (data ?? []).filter((s) => !category || s.category === category), [data, category]);

  const setCategory = (c: Category | "") => {
    const next = new URLSearchParams(params);
    if (c) next.set("category", c);
    else next.delete("category");
    setParams(next, { replace: true });
  };

  const columns: Column<StudentPerformanceRow>[] = [
    {
      key: "name",
      header: "Student",
      cell: (s) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-slate-900">{s.full_name}</p>
          <p className="truncate text-xs text-slate-500">{s.grade ? `Grade ${s.grade}` : s.email}</p>
        </div>
      ),
    },
    {
      key: "score",
      header: "Score",
      cell: (s) => (
        <div className="flex w-40 items-center gap-2">
          <ProgressBar value={s.performance_score} tone={s.category} />
          <span className="w-12 text-right text-sm tabular-nums">{fmtPct(s.performance_score)}</span>
        </div>
      ),
    },
    { key: "category", header: "Category", cell: (s) => <CategoryBadge category={s.category} /> },
    { key: "updated", header: "Last result", cell: (s) => (s.performance_updated_at ? fromNow(s.performance_updated_at) : "—"), hideBelow: "lg" },
  ];

  return (
    <>
      <PageHeader title="Performance" description="Students grouped by academic performance (60% exam papers, 40% session tests)" />
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {CATEGORIES.map((c) => {
          const active = category === c;
          return (
            <button
              key={c}
              onClick={() => setCategory(active ? "" : c)}
              className={cn("rounded-xl bg-white p-3 text-left shadow-sm ring-1 ring-slate-200 transition hover:shadow", active && `ring-2 ${RING[CATEGORY_TONE[c]]}`)}
              aria-pressed={active}
            >
              <p className="text-sm font-medium text-slate-700">{CATEGORY_LABEL[c]}</p>
              <p className="text-2xl font-semibold tabular-nums">{counts[c] ?? 0}</p>
              <p className="text-xs text-slate-500">{CATEGORY_HINT[c]}</p>
            </button>
          );
        })}
      </div>
      <Card>
        <div className="border-b border-slate-100 p-3 sm:p-4">
          <SearchInput value={search} onChange={setSearch} placeholder="Search students" className="sm:max-w-xs" />
        </div>
        {isLoading ? (
          <Spinner />
        ) : error ? (
          <div className="p-4">
            <ErrorState error={error} onRetry={refetch} />
          </div>
        ) : (
          <DataTable
            rows={rows}
            columns={columns}
            rowKey={(s) => s.id}
            onRowClick={(s) => navigate(`/performance/${s.id}`)}
            empty={<EmptyState icon={BarChart3} title="No students in this category" />}
            mobileCard={(s) => (
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{s.full_name}</p>
                  <p className="text-sm text-slate-500 tabular-nums">{fmtPct(s.performance_score)}</p>
                </div>
                <CategoryBadge category={s.category} />
              </div>
            )}
          />
        )}
      </Card>
    </>
  );
}
