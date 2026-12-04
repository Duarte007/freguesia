import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

// Áreas logadas. A checagem de role (cliente, dono, admin) acontece no servidor com a role do banco.
const isProtected = createRouteMatcher(["/c(.*)", "/onboarding(.*)", "/s(.*)", "/admin(.*)"]);

export default clerkMiddleware(async (auth, req) => {
  if (isProtected(req)) await auth.protect();
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
