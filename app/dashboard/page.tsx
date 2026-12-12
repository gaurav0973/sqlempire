import type { Metadata } from "next";
import { currentUser } from "@clerk/nextjs/server";
import { notFound } from "next/navigation";
import { isAdminMetadata } from "@/lib/admin-role";
import { AdminDashboard } from "@/ui/admin/admin-dashboard";
import { Backdrop } from "@/ui/chai/backdrop";

export const metadata: Metadata = {
  title: "Dashboard",
  robots: { index: false, follow: false },
};

/** Admins only. Anyone else gets the same "not found" page as any address that does not exist. */
export default async function DashboardPage() {
  const user = await currentUser();
  if (!user || !isAdminMetadata(user.publicMetadata)) notFound();
  // A first name when the account has one, else the username, else the start of the email address.
  const name =
    user.firstName ??
    user.username ??
    user.primaryEmailAddress?.emailAddress.split("@")[0] ??
    "admin";
  return (
    <div className="relative">
      <Backdrop />
      <AdminDashboard selfId={user.id} name={name} />
    </div>
  );
}
