import { verifyWebhook } from "@clerk/nextjs/webhooks";
import type { NextRequest } from "next/server";
import { useCases } from "@/server/container";

/** Recebe eventos do Clerk (assinados via Svix) e sincroniza a tabela `users`. */
export async function POST(req: NextRequest) {
  let evt;
  try {
    evt = await verifyWebhook(req);
  } catch {
    return new Response("Assinatura inválida", { status: 400 });
  }

  const sync = useCases.syncUserFromAuth();
  if (evt.type === "user.created" || evt.type === "user.updated") {
    const u = evt.data;
    const primaryEmail = u.email_addresses.find((e) => e.id === u.primary_email_address_id)?.email_address ?? null;
    const primaryPhone = u.phone_numbers.find((p) => p.id === u.primary_phone_number_id)?.phone_number ?? null;
    await sync.execute({
      type: evt.type,
      user: {
        authUserId: u.id,
        name: [u.first_name, u.last_name].filter(Boolean).join(" "),
        email: primaryEmail,
        phoneE164: primaryPhone,
      },
    });
  } else if (evt.type === "user.deleted" && evt.data.id) {
    await sync.execute({ type: "user.deleted", authUserId: evt.data.id });
  }
  return new Response("ok");
}
