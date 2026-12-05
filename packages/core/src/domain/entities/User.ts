import type { PlatformRole } from "../value-objects/PlatformRole";

export interface User {
  id: string;
  authUserId: string;
  name: string;
  email: string | null;
  phoneE164: string | null;
  platformRole: PlatformRole;
  /** Language of the app, emails and push notices. */
  locale: UserLocale;
}

export const USER_LOCALES = ["pt", "en"] as const;
export type UserLocale = (typeof USER_LOCALES)[number];
export const parseUserLocale = (v: unknown): UserLocale => (v === "en" ? "en" : "pt");

/** Names the app fills in when the provider has none (see SyncUserFromAuth): not a real name. */
export function placeholderNames(email: string | null): string[] {
  const prefix = email?.split("@")[0];
  return prefix ? [prefix, "Sem nome"] : ["Sem nome"];
}

/** The profile the app asks for on the first visit: a real name and a phone. */
export const isProfileComplete = (user: Pick<User, "name" | "email" | "phoneE164">): boolean =>
  user.phoneE164 !== null && !placeholderNames(user.email).includes(user.name);
