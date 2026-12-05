import { timingSafeEqual } from "node:crypto";
import { connection } from "next/server";
import { serverEnv } from "@/server/env";
import { serviceDb, useCases } from "@/server/container";

function authorized(req: Request): boolean {
  const secret = serverEnv().CRON_SECRET;
  if (!secret) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

/**
 * Daily job (Vercel Cron, 8:00 in São Paulo): closes last month on the 1st for stores that opted in, marks
 * overdue invoices, queues payment reminders, sends pending notifications and validates receipts left pending.
 * Actions also process the outbox right after responding; this retries what failed.
 */
export async function GET(req: Request) {
  await connection(); // request-time only: never prerender this route at build
  if (!authorized(req)) return new Response("unauthorized", { status: 401 });
  const db = serviceDb();
  const step = async (fn: string) => {
    const { data, error } = await db.rpc(fn);
    if (error) console.error(fn, error);
    return (data as number | null) ?? null;
  };
  const autoClosed = await step("auto_close_months");
  const overdue = await step("refresh_overdue_invoices");
  const reminders = await step("queue_payment_reminders");
  // several batches: the 1st of the month can queue many invoice emails at once
  let done = 0;
  let failed = 0;
  for (let i = 0; i < 5; i++) {
    const r = await useCases.processOutbox().execute(100);
    done += r.done;
    failed += r.failed;
    if (r.done + r.failed < 100) break;
  }
  const staleReceipts = await useCases.validateReceipt().executeStale();
  return Response.json({ autoClosed, overdue, reminders, done, failed, staleReceipts });
}
