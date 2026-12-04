import "server-only";
import { auth, currentUser } from "@clerk/nextjs/server";
import {
  BecomeStoreOwner,
  EnsureUserFromAuth,
  RegisterSale,
  SaveCustomer,
  SaveProduct,
  SyncUserFromAuth,
  parsePlatformRole,
  type User,
} from "@freguesia/core";
import { ClerkAuthDirectory } from "@freguesia/infra/clerk";
import {
  SupabaseCatalogRepository,
  SupabaseCustomerRepository,
  SupabaseSalesRepository,
  SupabaseStoreRepository,
  SupabaseUserRepository,
  createServiceClient,
  createUserClient,
} from "@freguesia/infra/supabase";
import { cache } from "react";
import { serverEnv } from "./env";

/** Composition root: the only place that wires ports to adapters. */
function supabaseEnv() {
  const env = serverEnv();
  return { url: env.NEXT_PUBLIC_SUPABASE_URL, publishableKey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, secretKey: env.SUPABASE_SECRET_KEY };
}

/** Supabase without RLS: only webhooks, jobs, user sync and super admin. */
export function serviceDb() {
  return createServiceClient(supabaseEnv());
}

function directory() {
  return new ClerkAuthDirectory(serverEnv().CLERK_SECRET_KEY);
}

export interface AppContext {
  user: User;
  impersonatorId: string | null;
  stores: SupabaseStoreRepository;
  catalog: SupabaseCatalogRepository;
  customers: SupabaseCustomerRepository;
  sales: SupabaseSalesRepository;
}

/**
 * Request context (memoized per request): ensures the user exists in the database without relying
 * on the webhook and builds repositories with the user's token (RLS applies to everything).
 */
export const appContext = cache(async (): Promise<AppContext | null> => {
  const { userId, getToken, sessionClaims, actor } = await auth();
  if (!userId) return null;
  const clerkUser = await currentUser();
  if (!clerkUser) return null;

  const email = clerkUser.primaryEmailAddress?.emailAddress ?? null;
  const { user } = await new EnsureUserFromAuth(new SupabaseUserRepository(serviceDb()), directory()).execute(
    {
      authUserId: userId,
      name: [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ") || email?.split("@")[0] || "Sem nome",
      email,
      phoneE164: clerkUser.primaryPhoneNumber?.phoneNumber ?? null,
    },
    (sessionClaims as { platformRole?: unknown } | null)?.platformRole === undefined
      ? null
      : parsePlatformRole((sessionClaims as { platformRole?: unknown }).platformRole),
  );

  const db = createUserClient(supabaseEnv(), () => getToken());
  const uid = async () => user.id;
  return {
    user,
    impersonatorId: (actor as { sub?: string } | undefined)?.sub ?? null,
    stores: new SupabaseStoreRepository(db, uid),
    catalog: new SupabaseCatalogRepository(db),
    customers: new SupabaseCustomerRepository(db, uid),
    sales: new SupabaseSalesRepository(db),
  };
});

export const useCases = {
  syncUserFromAuth: () => new SyncUserFromAuth(new SupabaseUserRepository(serviceDb())),
  becomeStoreOwner: (ctx: AppContext) =>
    new BecomeStoreOwner(new SupabaseUserRepository(serviceDb()), directory(), () => ctx.stores),
  saveProduct: (ctx: AppContext) => new SaveProduct(ctx.catalog),
  saveCustomer: (ctx: AppContext) => new SaveCustomer(ctx.customers),
  registerSale: (ctx: AppContext) => new RegisterSale(ctx.sales),
};
