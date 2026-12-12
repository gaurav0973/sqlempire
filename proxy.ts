import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

/**
 * Everything except these needs a signed-in user. The home page stays open so a visitor can see what the
 * site is and where to sign in; the sign-in pages must be open or nobody could ever sign in; Clerk's
 * webhook has no session and proves itself with its signature instead (app/api/webhooks/clerk).
 */
const isPublic = createRouteMatcher([
  "/",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/api/webhooks/clerk",
  "/api/announcement",
  "/api/visit",
  "/robots.txt",
  "/sitemap.xml",
]);

const isApi = createRouteMatcher(["/api(.*)"]);

export default clerkMiddleware(
  async (auth, req) => {
    if (isPublic(req)) return;
    // Data requests get a plain 401. Only pages are sent to /sign-in and brought back afterwards.
    if (isApi(req)) {
      const { userId } = await auth();
      if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
      return;
    }
    await auth.protect();
  },
  { signInUrl: "/sign-in", signUpUrl: "/sign-up" },
);

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
