import { GraduationCap, UserPlus } from "lucide-react";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { Button } from "@/components/ui/Button";
import { DataTable, Pagination, SearchInput, type Column } from "@/components/ui/DataTable";
import { Avatar, Badge, Card, CategoryBadge, EmptyState, ErrorState, PageHeader, Spinner } from "@/components/ui/Display";
import { Select } from "@/components/ui/Form";
import { CATEGORY_LABEL, fmtMoney, fmtPct, fromNow, ROLE_LABEL } from "@/lib/format";
import { useUsers, type UserFilters } from "@/lib/queries";
import { CATEGORIES, type Category, type Role, type User } from "@/lib/types";
import { useMe } from "@/store/auth";
import { canCreateUsers, CreateUserModal } from "./CreateUserModal";

type View = "STUDENT" | "TUTOR" | "STAFF";
const PAGE_SIZE = 25;

const TITLES: Record<View, { title: string; description: string }> = {
  STUDENT: { title: "Students", description: "Everyone enrolled at the centre" },
  TUTOR: { title: "Tutors", description: "Teaching staff and their students" },
  STAFF: { title: "Staff", description: "Admin, sales and coordinator accounts" },
};

function StatusBadge({ user }: { user: User }) {
  if (user.is_blocked) return <Badge tone="red">Blocked</Badge>;
  if (!user.is_verified) return <Badge tone="amber">Invite pending</Badge>;
  return <Badge tone="green">Active</Badge>;
}

export function UsersPage() {
  const me = useMe();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [creating, setCreating] = useState(false);

  const rawView = (params.get("role") ?? "STUDENT") as View;
  const view: View = me.role !== "ADMIN" && rawView === "STAFF" ? "STUDENT" : rawView;
  const search = params.get("search") ?? "";
  const category = (params.get("category") ?? "") as Category | "";
  const unassigned = params.get("unassigned") === "1";
  const page = Number(params.get("page") ?? 1);

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    if (!("page" in patch)) next.delete("page");
    setParams(next, { replace: true });
  };

  const filters: UserFilters = {
    role: view === "STAFF" ? undefined : (view as Role),
    staff: view === "STAFF" || undefined,
    search: search || undefined,
    category: view === "STUDENT" && category ? category : undefined,
    unassigned: view === "STUDENT" && unassigned ? true : undefined,
    page,
    page_size: PAGE_SIZE,
  };
  const { data, isLoading, isFetching, error, refetch } = useUsers(filters);

  const columns: Column<User>[] = [
    {
      key: "name",
      header: "Name",
      cell: (u) => (
        <div className="flex items-center gap-3">
          <Avatar name={u.full_name} src={u.profile_pic} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-medium text-slate-900">{u.full_name}</p>
            <p className="truncate text-xs text-slate-500">{u.email}</p>
          </div>
        </div>
      ),
    },
    ...(view === "STUDENT"
      ? ([
          { key: "grade", header: "Grade", cell: (u) => u.student_profile?.grade || "—", hideBelow: "md" },
          {
            key: "tutors",
            header: "Tutors",
            hideBelow: "lg",
            cell: (u) => (u.tutors.length ? u.tutors.map((t) => t.full_name).join(", ") : <Badge tone="amber">Unassigned</Badge>),
          },
          {
            key: "performance",
            header: "Performance",
            cell: (u) =>
              u.student_profile ? (
                <div className="flex items-center gap-2">
                  <CategoryBadge category={u.student_profile.category} />
                  <span className="text-xs text-slate-500 tabular-nums">{fmtPct(u.student_profile.performance_score)}</span>
                </div>
              ) : null,
          },
          { key: "fee", header: "Monthly fee", hideBelow: "xl", cell: (u) => fmtMoney(u.student_profile?.monthly_fee) },
        ] satisfies Column<User>[])
      : view === "TUTOR"
        ? ([
            { key: "subjects", header: "Subjects", hideBelow: "md", cell: (u) => u.subjects.map((s) => s.name).join(", ") || "—" },
            { key: "students", header: "Students", cell: (u) => u.student_count },
          ] satisfies Column<User>[])
        : ([{ key: "role", header: "Role", cell: (u) => <Badge tone="violet">{ROLE_LABEL[u.role]}</Badge> }] satisfies Column<User>[])),
    { key: "status", header: "Status", cell: (u) => <StatusBadge user={u} />, hideBelow: "md" },
    { key: "joined", header: "Joined", cell: (u) => fromNow(u.date_joined), hideBelow: "xl" },
  ];

  const canCreate = canCreateUsers(me.role) && (me.role === "ADMIN" || view === "STUDENT");
  const createRole: Role | undefined = view === "STAFF" ? "COORDINATOR" : view;

  return (
    <>
      <PageHeader
        title={TITLES[view].title}
        description={data ? `${data.count} ${data.count === 1 ? "account" : "accounts"} · ${TITLES[view].description}` : TITLES[view].description}
        actions={
          canCreate && (
            <Button icon={<UserPlus className="size-4" />} onClick={() => setCreating(true)}>
              Add {view === "STAFF" ? "staff" : view === "TUTOR" ? "tutor" : "student"}
            </Button>
          )
        }
      />
      <Card>
        <div className="flex flex-col gap-3 border-b border-slate-100 p-3 sm:flex-row sm:items-center sm:p-4">
          <SearchInput value={search} onChange={(v) => update({ search: v })} placeholder="Search name, email or phone" className="sm:max-w-xs sm:flex-1" />
          {view === "STUDENT" && (
            <div className="flex gap-2">
              <Select
                aria-label="Category"
                containerClassName="flex-1 sm:w-48 sm:flex-none"
                value={category}
                onChange={(e) => update({ category: e.target.value })}
                placeholder="All categories"
                options={CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))}
              />
              <Button variant={unassigned ? "primary" : "secondary"} onClick={() => update({ unassigned: unassigned ? null : "1" })}>
                Unassigned
              </Button>
            </div>
          )}
        </div>
        {isLoading ? (
          <Spinner />
        ) : error ? (
          <div className="p-4">
            <ErrorState error={error} onRetry={refetch} />
          </div>
        ) : (
          <>
            <DataTable
              rows={data?.items ?? []}
              columns={columns}
              rowKey={(u) => u.id}
              loading={isFetching}
              onRowClick={(u) => navigate(`/users/${u.id}`)}
              empty={<EmptyState icon={GraduationCap} title="No accounts found" description={search || category || unassigned ? "Try clearing the filters." : undefined} />}
              mobileCard={(u) => (
                <div className="flex items-center gap-3">
                  <Avatar name={u.full_name} src={u.profile_pic} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{u.full_name}</p>
                    <p className="truncate text-sm text-slate-500">
                      {view === "STUDENT"
                        ? [u.student_profile?.grade && `Grade ${u.student_profile.grade}`, u.tutors.map((t) => t.full_name).join(", ") || "No tutor"].filter(Boolean).join(" · ")
                        : view === "TUTOR"
                          ? `${u.student_count} students · ${u.subjects.map((s) => s.name).join(", ") || "No subjects"}`
                          : ROLE_LABEL[u.role]}
                    </p>
                  </div>
                  {view === "STUDENT" && u.student_profile ? <CategoryBadge category={u.student_profile.category} /> : <StatusBadge user={u} />}
                </div>
              )}
            />
            <Pagination page={page} pageSize={PAGE_SIZE} count={data?.count ?? 0} onChange={(p) => update({ page: String(p) })} />
          </>
        )}
      </Card>
      <CreateUserModal open={creating} onClose={() => setCreating(false)} defaultRole={createRole} />
    </>
  );
}
