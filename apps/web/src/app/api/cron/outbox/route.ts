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
 * Daily job (Vercel Cron): marks overdue invoices, sends pending notifications and validates receipts left pending.
 * Actions also process the outbox right after responding; this retries what failed.
 */
export async function GET(req: Request) {
  await connection(); // request-time only: never prerender this route at build
  if (!authorized(req)) return new Response("unauthorized", { status: 401 });
  const { data: overdue, error } = await serviceDb().rpc("refresh_overdue_invoices");
  if (error) console.error("refresh_overdue_invoices", error);
  const result = await useCases.processOutbox().execute(100);
  const staleReceipts = await useCases.validateReceipt().executeStale();
  return Response.json({ overdue: overdue ?? null, ...result, staleReceipts });
}
