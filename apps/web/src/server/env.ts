import "server-only";
import { z } from "zod";

const schema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  SUPABASE_SECRET_KEY: z.string().min(1),
  CLERK_SECRET_KEY: z.string().min(1),
  // Email (optional: without a key, emails are only logged)
  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().min(3).default("Freguesia <onboarding@resend.dev>"),
  // Protects /api/cron/*; Vercel Cron sends it as a Bearer token
  CRON_SECRET: z.string().min(16).optional(),
  // Public base URL for links in emails
  NEXT_PUBLIC_APP_URL: z.url().optional(),
  VERCEL_PROJECT_PRODUCTION_URL: z.string().optional(),
  // Receipt reading with AI (optional: without it, only PDFs with text are read; images go to manual review)
  ANTHROPIC_API_KEY: z.string().min(1).optional(),
  // Web Push (optional: without the keys, push is off and only email is sent)
  VAPID_PUBLIC_KEY: z.string().min(1).optional(),
  VAPID_PRIVATE_KEY: z.string().min(1).optional(),
  VAPID_SUBJECT: z.string().min(1).default("mailto:avisos@freguesia.app"),
  // Contact shown on the terms and privacy pages (optional)
  SUPPORT_EMAIL: z.email().optional(),
});

/** Reads and validates env vars lazily, with a clear error when one is missing. */
export function serverEnv() {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const missing = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Missing or invalid environment variables: ${missing}`);
  }
  return parsed.data;
}

/** Base URL for absolute links (emails). */
export function appUrl(): string {
  const env = serverEnv();
  if (env.NEXT_PUBLIC_APP_URL) return env.NEXT_PUBLIC_APP_URL;
  if (env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}

/** Contact email for the legal pages, when set. */
export function supportEmail(): string | null {
  // read on its own: the legal pages are prerendered, also where the other server vars are absent (CI)
  const parsed = z.email().safeParse(process.env.SUPPORT_EMAIL);
  return parsed.success ? parsed.data : null;
}
