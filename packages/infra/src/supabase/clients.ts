import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export interface SupabaseEnv {
  url: string;
  publishableKey: string;
  secretKey?: string;
}

/**
 * Client com o token do usuário logado (Clerk como Third-Party Auth).
 * O RLS do Postgres vale para tudo que passar por aqui.
 */
export function createUserClient(env: SupabaseEnv, getToken: () => Promise<string | null>): SupabaseClient {
  return createClient(env.url, env.publishableKey, {
    accessToken: async () => (await getToken()) ?? null,
    auth: { persistSession: false },
  });
}

/**
 * Client com a secret key: ignora RLS. Só para jobs, webhooks e o painel do super admin.
 * Nunca usar em código que roda no navegador.
 */
export function createServiceClient(env: SupabaseEnv): SupabaseClient {
  if (!env.secretKey) throw new Error("SUPABASE_SECRET_KEY ausente");
  return createClient(env.url, env.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
