import { systemInfo } from "@/db/admin";
import { adminRoute } from "@/lib/admin-server";
import { json } from "@/lib/http";

/** Whether the pieces the site needs are there. Only yes or no for settings: never a value. */
export const GET = adminRoute("admin system", async () => {
  return json({
    ...(await systemInfo()),
    env: {
      database: !!process.env.DATABASE_URL,
      clerkPublishableKey: !!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
      clerkSecretKey: !!process.env.CLERK_SECRET_KEY,
      clerkWebhookSecret: !!process.env.CLERK_WEBHOOK_SIGNING_SECRET,
    },
    runtime: {
      node: process.version,
      environment: process.env.NODE_ENV,
      uptimeSeconds: Math.round(process.uptime()),
      memoryMb: Math.round(process.memoryUsage().rss / 1048576),
    },
  });
});
