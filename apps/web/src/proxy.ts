import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import createIntlMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

const intl = createIntlMiddleware(routing);

// Signed-in areas, with or without the /en prefix. Role checks (customer, owner, admin) happen on
// the server using the database role. Exact segments: a bare "/s(.*)" would also match "/sign-in".
const areas = ["/c", "/c/(.*)", "/s", "/s/(.*)", "/onboarding", "/onboarding/(.*)", "/invite/(.*)", "/admin", "/admin/(.*)", "/welcome",
  // the storefront (/explore, /stores/[slug]) is public; ordering needs an account
  "/stores/(.*)/checkout"];
const isProtected = createRouteMatcher([...areas, ...areas.map((a) => `/en${a}`)]);

export default clerkMiddleware(async (auth, req) => {
  if (req.nextUrl.pathname.startsWith("/api/")) return;
  if (isProtected(req)) await auth.protect();
  // lets server code send the user back here after the profile step (/welcome?next=);
  // next-intl copies the request headers into its rewrite
  req.headers.set("x-pathname", req.nextUrl.pathname + req.nextUrl.search);
  return intl(req);
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
