import "server-only";
import { auth, currentUser } from "@clerk/nextjs/server";
import {
  ChangeUserRole,
  SetStoreStatus,
  StartImpersonation,
  CancelSale,
  CompleteProfile,
  CreateStore,
  SetLocale,
  isProfileComplete,
  EnsureUserFromAuth,
  ExportMonthCsv,
  ManageCash,
  ManageCatalog,
  ManageProductImage,
  ManageInvoices,
  NotifyOrder,
  PlaceOrder,
  ProcessOutbox,
  ReportPayment,
  ReviewOrder,
  ManageCustomers,
  RegisterSale,
  SaveCustomer,
  SaveProduct,
  SyncUserFromAuth,
  UpdateStoreSettings,
  ValidateReceipt,
  parsePlatformRole,
  type User,
} from "@freguesia/core";
import { ClerkAuthDirectory } from "@freguesia/infra/clerk";
import { ConsoleEmailSender, ResendEmailSender } from "@freguesia/infra/email";
import { WebPushSender } from "@freguesia/infra/push";
import { ClaudeReceiptExtractor, CompositeReceiptExtractor, PdfTextReceiptExtractor } from "@freguesia/infra/receipts";
import {
  SupabaseAdminRepository,
  SupabaseNotificationPreferences,
  SupabaseCashRepository,
  SupabaseCatalogRepository,
  SupabaseCustomerRepository,
  SupabaseInvoiceRepository,
  SupabaseNotificationContextLoader,
  SupabaseOrderNotificationContextLoader,
  SupabaseOutboxRepository,
  SupabaseProductImageStorage,
  SupabaseReceiptStorage,
  SupabaseReceiptValidationRepository,
  SupabaseReportsRepository,
  SupabaseSalesRepository,
  SupabaseStoreRepository,
  SupabaseStorefrontRepository,
  SupabaseUserRepository,
  createServiceClient,
  createUserClient,
} from "@freguesia/infra/supabase";
import { createHash } from "node:crypto";
import { cache } from "react";
import { appUrl, serverEnv } from "./env";

/** Composition root: the only place that wires ports to adapters. */
function supabaseEnv() {
  const env = serverEnv();
  return { url: env.NEXT_PUBLIC_SUPABASE_URL, publishableKey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, secretKey: env.SUPABASE_SECRET_KEY };
}

/** Supabase without RLS: only webhooks, jobs, user sync and super admin. */
export function serviceDb() {
  return createServiceClient(supabaseEnv());
}

/** Receipts bucket (private). Paths come from rows the user could read through RLS. */
export function receipts() {
  return new SupabaseReceiptStorage(serviceDb());
}

function emailSender() {
  const env = serverEnv();
  return env.RESEND_API_KEY ? new ResendEmailSender(env.RESEND_API_KEY, env.EMAIL_FROM) : new ConsoleEmailSender();
}

/** Web Push to the user's devices; null (off) while the VAPID keys are not set. */
function pushSender() {
  const env = serverEnv();
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return null;
  return new WebPushSender(serviceDb(), { publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY, subject: env.VAPID_SUBJECT });
}

/** Public VAPID key for the browser's push subscription (null when push is off). */
export function vapidPublicKey(): string | null {
  const env = serverEnv();
  return env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY ? env.VAPID_PUBLIC_KEY : null;
}

const newId = () => crypto.randomUUID();

/** PDF text first (free); Claude's vision for images, scans and unclear PDFs when a key is set. */
function receiptExtractor() {
  const key = serverEnv().ANTHROPIC_API_KEY;
  return new CompositeReceiptExtractor(new PdfTextReceiptExtractor(), key ? new ClaudeReceiptExtractor(key) : null);
}

const sha256 = async (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

function directory() {
  return new ClerkAuthDirectory(serverEnv().CLERK_SECRET_KEY);
}

export interface AppContext {
  user: User;
  /** False until the user has a real name (not the email placeholder) and a phone: the app asks for both. */
  profileComplete: boolean;
  impersonatorId: string | null;
  stores: SupabaseStoreRepository;
  catalog: SupabaseCatalogRepository;
  customers: SupabaseCustomerRepository;
  sales: SupabaseSalesRepository;
  invoices: SupabaseInvoiceRepository;
  cash: SupabaseCashRepository;
  notifications: SupabaseNotificationPreferences;
  admin: SupabaseAdminRepository;
  reports: SupabaseReportsRepository;
}

/**
 * Request context (memoized per request): ensures the user exists in the database without relying
 * on the webhook and builds repositories with the user's token (RLS applies to everything).
 */
export const appContext = cache(async (): Promise<AppContext | null> => {
  const { userId, getToken, actor } = await auth();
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
    // compare with the role stored at Clerk, not the (possibly stale) session token
    clerkUser.publicMetadata?.platformRole === undefined ? null : parsePlatformRole(clerkUser.publicMetadata.platformRole),
  );

  const db = createUserClient(supabaseEnv(), () => getToken());
  const uid = async () => user.id;
  return {
    user,
    profileComplete: isProfileComplete(user),
    impersonatorId: (actor as { sub?: string } | undefined)?.sub ?? null,
    stores: new SupabaseStoreRepository(db, uid),
    catalog: new SupabaseCatalogRepository(db),
    customers: new SupabaseCustomerRepository(db),
    sales: new SupabaseSalesRepository(db),
    invoices: new SupabaseInvoiceRepository(db),
    cash: new SupabaseCashRepository(db),
    notifications: new SupabaseNotificationPreferences(db),
    admin: new SupabaseAdminRepository(db),
    reports: new SupabaseReportsRepository(db),
  };
});

/**
 * Storefront for anyone: visitors query as anon, signed-in users with their token (favorites).
 * Does not sync the user: pages that write call appContext() first.
 */
export const storefront = cache(async () => {
  const { userId, getToken } = await auth();
  const db = createUserClient(supabaseEnv(), async () => (userId ? getToken() : null));
  return new SupabaseStorefrontRepository(db);
});

export const useCases = {
  syncUserFromAuth: () => new SyncUserFromAuth(new SupabaseUserRepository(serviceDb())),
  setLocale: () => new SetLocale(new SupabaseUserRepository(serviceDb())),
  completeProfile: () => new CompleteProfile(new SupabaseUserRepository(serviceDb()), directory()),
  createStore: (ctx: AppContext) => new CreateStore(() => ctx.stores),
  saveProduct: (ctx: AppContext) => new SaveProduct(ctx.catalog),
  saveCustomer: (ctx: AppContext) => new SaveCustomer(ctx.customers),
  registerSale: (ctx: AppContext) => new RegisterSale(ctx.sales),
  placeOrder: (ctx: AppContext) => new PlaceOrder(ctx.sales),
  reviewOrder: (ctx: AppContext) => new ReviewOrder(ctx.sales),
  manageCatalog: (ctx: AppContext) => new ManageCatalog(ctx.catalog),
  manageProductImage: (ctx: AppContext) => new ManageProductImage(ctx.catalog, new SupabaseProductImageStorage(serviceDb()), newId),
  manageCustomers: (ctx: AppContext) => new ManageCustomers(ctx.customers),
  cancelSale: (ctx: AppContext) => new CancelSale(ctx.sales),
  updateStoreSettings: (ctx: AppContext) => new UpdateStoreSettings(ctx.stores),
  manageInvoices: (ctx: AppContext) => new ManageInvoices(ctx.invoices, receipts(), newId),
  reportPayment: (ctx: AppContext) => new ReportPayment(ctx.invoices, receipts(), newId),
  manageCash: (ctx: AppContext) => new ManageCash(ctx.cash),
  exportMonthCsv: (ctx: AppContext) => new ExportMonthCsv(ctx.sales, ctx.invoices, ctx.cash),
  changeUserRole: (ctx: AppContext) => new ChangeUserRole(ctx.admin, directory()),
  setStoreStatus: (ctx: AppContext) => new SetStoreStatus(ctx.admin),
  startImpersonation: (ctx: AppContext) => new StartImpersonation(ctx.admin, directory()),
  validateReceipt: () =>
    new ValidateReceipt(new SupabaseReceiptValidationRepository(serviceDb()), receipts(), receiptExtractor(), sha256),
  processOutbox: () => {
    const db = serviceDb();
    const validate = useCases.validateReceipt();
    const email = emailSender();
    const push = pushSender();
    const notifyOrder = new NotifyOrder(new SupabaseOrderNotificationContextLoader(db, appUrl()), email, push);
    const onOrder = (e: Parameters<NotifyOrder["execute"]>[0]) => notifyOrder.execute(e);
    return new ProcessOutbox(new SupabaseOutboxRepository(db), new SupabaseNotificationContextLoader(db, appUrl()), email, {
      "receipt.validate": async (e) => {
        if (typeof e.payload.payment_id === "string") await validate.execute(e.payload.payment_id);
      },
      "order.placed": onOrder,
      "order.confirmed": onOrder,
      "order.rejected": onOrder,
    }, push);
  },
};
