import type { AuditEntry } from "@freguesia/core";
import Link from "next/link";
import { Card, EmptyState } from "@/components/ui/card";
import { dateTimeBr } from "@/lib/format";

export const ROLE_LABEL: Record<string, string> = { customer: "Cliente", store_owner: "Dono de loja", super_admin: "Super admin" };

function describe(e: AuditEntry): string {
  switch (e.action) {
    case "user.role_changed":
      return `mudou o papel de ${ROLE_LABEL[e.details.from ?? ""] ?? e.details.from} para ${ROLE_LABEL[e.details.to ?? ""] ?? e.details.to}`;
    case "store.suspended":
      return "suspendeu a loja";
    case "store.reactivated":
      return "reativou a loja";
    case "impersonation.started":
      return "entrou no app como este usuário";
  }
}

/** Admin actions, newest first. */
export function AuditList({ entries, showTarget = true }: { entries: AuditEntry[]; showTarget?: boolean }) {
  if (entries.length === 0) return <EmptyState title="Nenhuma ação registrada ainda" />;
  return (
    <Card className="divide-y divide-border p-0">
      {entries.map((e) => (
        <div key={e.id} className="grid gap-0.5 px-4 py-3 text-sm">
          <p>
            <span className="font-medium">{e.actorName}</span> {describe(e)}
            {showTarget ? (
              <>
                {" · "}
                {e.targetName ? (
                  <Link href={`/admin/${e.targetType === "user" ? "users" : "stores"}/${e.targetId}`} className="font-medium text-brand hover:underline">
                    {e.targetName}
                  </Link>
                ) : (
                  <span className="text-muted">removido</span>
                )}
              </>
            ) : null}
          </p>
          {e.details.reason ? <p className="text-muted">Motivo: {e.details.reason}</p> : null}
          <p className="text-xs text-muted">{dateTimeBr(e.createdAt)}</p>
        </div>
      ))}
    </Card>
  );
}
