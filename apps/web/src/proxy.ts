import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { canAccessArea, parsePlatformRole } from "@freguesia/core";
import { NextResponse } from "next/server";

const isCustomerArea = createRouteMatcher(["/c(.*)", "/onboarding(.*)"]);
const isStoreArea = createRouteMatcher(["/s(.*)"]);
const isAdminArea = createRouteMatcher(["/admin(.*)"]);

export default clerkMiddleware(async (auth, req) => {
  if (!isCustomerArea(req) && !isStoreArea(req) && !isAdminArea(req)) return;

  await auth.protect();
  const { sessionClaims } = await auth();
  const role = parsePlatformRole((sessionClaims as { platformRole?: unknown } | null)?.platformRole);

  if (isAdminArea(req) && !canAccessArea(role, "admin")) {
    return NextResponse.redirect(new URL("/", req.url));
  }
  if (isStoreArea(req) && !canAccessArea(role, "store")) {
    return NextResponse.redirect(new URL("/onboarding", req.url));
  }
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
