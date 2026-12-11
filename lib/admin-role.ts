/**
 * Who counts as an admin. The one rule, shared by the header (to show the Dashboard link), the page and the
 * API (which check it again on the server, so hiding the link is only a courtesy): the Clerk user's public
 * metadata says `{ "role": "admin" }`. Set it in the Clerk dashboard, or by an admin from the Users tab.
 */
export function isAdminMetadata(publicMetadata: unknown): boolean {
  return (
    typeof publicMetadata === "object" &&
    publicMetadata !== null &&
    (publicMetadata as { role?: unknown }).role === "admin"
  );
}
