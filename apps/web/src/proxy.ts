import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

// Signed-in areas. Role checks (customer, owner, admin) happen on the server using the database role.
// Exact segments: a bare "/s(.*)" would also match "/sign-in" and loop.
const isProtected = createRouteMatcher([
  "/c",
  "/c/(.*)",
  "/s",
  "/s/(.*)",
  "/onboarding",
  "/onboarding/(.*)",
  "/invite/(.*)",
  "/admin",
  "/admin/(.*)",
  "/welcome",
  // the storefront (/explore, /stores/[slug]) is public; ordering needs an account
  "/stores/(.*)/checkout",
]);

export default clerkMiddleware(async (auth, req) => {
  if (isProtected(req)) await auth.protect();
  // lets server code send the user back here after the profile step (/welcome?next=)
  if (req.nextUrl.pathname.startsWith("/api/")) return;
  const headers = new Headers(req.headers);
  headers.set("x-pathname", req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.next({ request: { headers } });
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
