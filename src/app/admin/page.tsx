import { notFound } from "next/navigation";
import { getCurrentUser, isAuthorizedAdmin } from "@/lib/auth/session";
import { AdminDashboard } from "@/components/AdminDashboard";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user || !(await isAuthorizedAdmin(user))) {
    notFound();
  }

  return <AdminDashboard currentAdminId={user.id} />;
}
