import { Bell, CheckCheck } from "lucide-react";
import { useState } from "react";
import { NotificationItem } from "@/components/layout/NotificationPanel";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState, ErrorState, PageHeader, Spinner, Tabs } from "@/components/ui/Display";
import { useNotificationMutations, useNotifications } from "@/lib/queries";

export function NotificationsPage() {
  const { data, isLoading, error, refetch } = useNotifications();
  const { markAll } = useNotificationMutations();
  const [tab, setTab] = useState<"all" | "unread">("all");
  const items = (data?.results ?? []).filter((n) => tab === "all" || !n.is_read);

  return (
    <>
      <PageHeader
        title="Notifications"
        actions={
          !!data?.unread_count && (
            <Button variant="secondary" icon={<CheckCheck className="size-4" />} loading={markAll.isPending} onClick={() => markAll.mutate()}>
              Mark all read
            </Button>
          )
        }
      />
      <Tabs
        className="mb-4"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "all", label: "All" },
          { value: "unread", label: "Unread", count: data?.unread_count ?? 0 },
        ]}
      />
      <Card className="mx-auto max-w-3xl">
        {isLoading ? (
          <Spinner />
        ) : error ? (
          <div className="p-4">
            <ErrorState error={error} onRetry={refetch} />
          </div>
        ) : !items.length ? (
          <EmptyState icon={Bell} title={tab === "unread" ? "You're all caught up" : "No notifications yet"} />
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((n) => (
              <li key={n.id}>
                <NotificationItem n={n} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
