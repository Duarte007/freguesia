import type { AuditEntry } from "@freguesia/core";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Card, EmptyState } from "@/components/ui/card";
import { dateTimeBr } from "@/lib/format";
import { getLabels } from "@/lib/labels-server";

type T = (key: string, values?: Record<string, string | number>) => string;

function describe(e: AuditEntry, t: T, role: Record<string, string>): string {
  switch (e.action) {
    case "user.role_changed":
      return t("roleChanged", { from: role[e.details.from ?? ""] ?? e.details.from ?? "", to: role[e.details.to ?? ""] ?? e.details.to ?? "" });
    case "store.suspended":
      return t("storeSuspended");
    case "store.reactivated":
      return t("storeReactivated");
    case "impersonation.started":
      return t("impersonationStarted");
  }
}

/** Admin actions, newest first. */
export async function AuditList({ entries, showTarget = true }: { entries: AuditEntry[]; showTarget?: boolean }) {
  const [t, { ROLE }] = await Promise.all([getTranslations("audit"), getLabels()]);
  if (entries.length === 0) return <EmptyState title={t("empty")} />;
  return (
    <Card className="divide-y divide-border p-0">
      {entries.map((e) => (
        <div key={e.id} className="grid gap-0.5 px-4 py-3 text-sm">
          <p>
            <span className="font-medium">{e.actorName}</span> {describe(e, t, ROLE)}
            {showTarget ? (
              <>
                {" · "}
                {e.targetName ? (
                  <Link href={`/admin/${e.targetType === "user" ? "users" : "stores"}/${e.targetId}`} className="font-medium text-brand hover:underline">
                    {e.targetName}
                  </Link>
                ) : (
                  <span className="text-muted">{t("removed")}</span>
                )}
              </>
            ) : null}
          </p>
          {e.details.reason ? <p className="text-muted">{t("reason", { reason: e.details.reason })}</p> : null}
          <p className="text-xs text-muted">{dateTimeBr(e.createdAt)}</p>
        </div>
      ))}
    </Card>
  );
}
