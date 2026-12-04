import "server-only";
import { auth } from "@clerk/nextjs/server";
import { SyncUserFromAuth } from "@freguesia/core";
import { createServiceClient, createUserClient, SupabaseUserRepository } from "@freguesia/infra/supabase";
import { serverEnv } from "./env";

/** Composition root: o único lugar que liga ports a adapters. */
function supabaseEnv() {
  const env = serverEnv();
  return { url: env.NEXT_PUBLIC_SUPABASE_URL, publishableKey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, secretKey: env.SUPABASE_SECRET_KEY };
}

/** Supabase com o token do usuário atual: o RLS se aplica. */
export async function userDb() {
  const { getToken } = await auth();
  return createUserClient(supabaseEnv(), () => getToken());
}

/** Supabase sem RLS: só webhooks, jobs e super admin. */
export function serviceDb() {
  return createServiceClient(supabaseEnv());
}

export const useCases = {
  syncUserFromAuth: () => new SyncUserFromAuth(new SupabaseUserRepository(serviceDb())),
};
