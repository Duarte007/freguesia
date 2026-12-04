import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export interface SupabaseEnv {
  url: string;
  publishableKey: string;
  secretKey?: string;
}

/**
 * Client that uses the signed-in user's token (Clerk as Third-Party Auth).
 * Postgres RLS applies to everything that goes through it.
 */
export function createUserClient(env: SupabaseEnv, getToken: () => Promise<string | null>): SupabaseClient {
  return createClient(env.url, env.publishableKey, {
    accessToken: async () => (await getToken()) ?? null,
    auth: { persistSession: false },
  });
}

/**
 * Client with the secret key: bypasses RLS. Only for jobs, webhooks and the super admin panel.
 * Never use it in code that runs in the browser.
 */
export function createServiceClient(env: SupabaseEnv): SupabaseClient {
  if (!env.secretKey) throw new Error("SUPABASE_SECRET_KEY is missing");
  return createClient(env.url, env.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
