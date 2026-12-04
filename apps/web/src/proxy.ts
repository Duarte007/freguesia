import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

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
  // the storefront (/explore, /stores/[slug]) is public; ordering needs an account
  "/stores/(.*)/checkout",
]);

export default clerkMiddleware(async (auth, req) => {
  if (isProtected(req)) await auth.protect();
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
