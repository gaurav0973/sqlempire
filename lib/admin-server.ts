import "server-only";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { headers } from "next/headers";
import { isAdminMetadata } from "./admin-role";
import { refuse, route } from "./http";

/** Who was an admin a moment ago, so a screen that makes several requests asks Clerk once, not every time. */
const recent = new Map<string, number>();
const REMEMBER_MS = 30_000;

/**
 * The signed-in admin's id. A yes from Clerk is remembered for 30 seconds, so
 * removing the role takes effect within that. A signed-out call is 401; a signed-in person who is not an
 * admin gets a 404, so the dashboard's API does not announce itself.
 */
async function signedInAdmin(): Promise<string> {
  const { userId } = await auth();
  if (!userId) throw refuse(401, "unauthorized");
  // The browser says where a request came from. Another site's page cannot make an admin act here.
  const origin = (await headers()).get("sec-fetch-site");
  if (origin && origin !== "same-origin" && origin !== "none") throw refuse(403, "forbidden");
  if ((recent.get(userId) ?? 0) > Date.now()) return userId;
  try {
    const user = await (await clerkClient()).users.getUser(userId);
    if (isAdminMetadata(user.publicMetadata)) {
      recent.set(userId, Date.now() + REMEMBER_MS);
      return userId;
    }
    recent.delete(userId);
  } catch (e) {
    console.error("admin check", e instanceof Error ? e.message : e);
    throw refuse(500, "server_error");
  }
  throw refuse(404, "not_found");
}

/** A route for the dashboard: only an admin reaches the handler. */
export const adminRoute = <C>(
  where: string,
  handler: (request: Request, context: C, adminId: string) => Promise<Response>,
) => route(where, signedInAdmin, handler);

export interface Person {
  id: string;
  name: string;
  email: string | null;
  imageUrl: string;
  admin: boolean;
  banned: boolean;
  signedUpAt: string;
}

const toPerson = (
  u: Awaited<ReturnType<Awaited<ReturnType<typeof clerkClient>>["users"]["getUser"]>>,
): Person => ({
  id: u.id,
  name: [u.firstName, u.lastName].filter(Boolean).join(" ") || u.username || "No name",
  email: u.primaryEmailAddress?.emailAddress ?? u.emailAddresses[0]?.emailAddress ?? null,
  imageUrl: u.imageUrl,
  admin: isAdminMetadata(u.publicMetadata),
  banned: u.banned,
  signedUpAt: new Date(u.createdAt).toISOString(),
});

/** Names, emails and photos for these Clerk ids (those Clerk no longer knows are left out). */
export async function describePeople(ids: string[]): Promise<Map<string, Person>> {
  const out = new Map<string, Person>();
  if (!ids.length) return out;
  const { data } = await (await clerkClient()).users.getUserList({ userId: ids, limit: 100 });
  for (const u of data) out.set(u.id, toPerson(u));
  return out;
}

/** Clerk ids of the accounts matching a name or email, plus the id itself when one is typed. */
export async function searchPeople(q: string): Promise<string[]> {
  const ids = new Set<string>();
  if (q.startsWith("user_")) ids.add(q);
  const { data } = await (await clerkClient()).users.getUserList({ query: q, limit: 25 });
  for (const u of data) ids.add(u.id);
  return [...ids];
}

/** Everyone who has an account, from Clerk (including people who never saved anything here). */
export async function countAccounts(): Promise<number> {
  return (await clerkClient()).users.getCount();
}

/** Give or take away the admin role. */
export async function setAdminRole(userId: string, admin: boolean): Promise<void> {
  await (
    await clerkClient()
  ).users.updateUserMetadata(userId, {
    publicMetadata: { role: admin ? "admin" : null },
  });
}
