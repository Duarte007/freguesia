export const PLATFORM_ROLES = ["customer", "store_owner", "super_admin"] as const;
export type PlatformRole = (typeof PLATFORM_ROLES)[number];

export function parsePlatformRole(value: unknown): PlatformRole {
  return PLATFORM_ROLES.includes(value as PlatformRole) ? (value as PlatformRole) : "customer";
}

/** App areas guarded by platform role. Access to a specific store is checked separately. */
export type AppArea = "customer" | "store" | "admin";

const AREA_ACCESS: Record<AppArea, readonly PlatformRole[]> = {
  customer: ["customer", "store_owner", "super_admin"],
  store: ["store_owner", "super_admin"],
  admin: ["super_admin"],
};

export function canAccessArea(role: PlatformRole, area: AppArea): boolean {
  return AREA_ACCESS[area].includes(role);
}
