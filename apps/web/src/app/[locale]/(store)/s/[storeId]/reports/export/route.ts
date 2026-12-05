import { DomainError } from "@freguesia/core";
import { z } from "zod";
import { useCases } from "@/server/container";
import { localized } from "@/lib/action-result";
import { requireStore } from "@/server/auth";

const query = z.object({
  kind: z.enum(["sales", "invoices", "cash"]),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
});

/** Monthly CSV download (sales, invoices or cash book), read with the user's token (RLS). */
export async function GET(request: Request, { params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const parsed = query.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return new Response(await localized("Pedido inválido."), { status: 400 });
  const { ctx, store } = await requireStore(storeId);
  try {
    const file = await useCases.exportMonthCsv(ctx).execute({ storeId, storeSlug: store.slug, ...parsed.data });
    return new Response(file.content, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${file.filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    if (e instanceof DomainError) return new Response(await localized(e.message), { status: 400 });
    throw e;
  }
}
