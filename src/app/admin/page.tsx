import { notFound } from "next/navigation";
import { getCurrentSessionAuth, isAuthorizedAdmin } from "@/lib/auth/session";
import { AdminDashboard } from "@/components/AdminDashboard";

export default async function AdminPage() {
  const sessionAuth = await getCurrentSessionAuth();
  if (
    !sessionAuth ||
    !(await isAuthorizedAdmin(sessionAuth.user)) ||
    (sessionAuth.user.totpEnabled && !sessionAuth.mfaVerified)
  ) {
    notFound();
  }

  return <AdminDashboard currentAdminId={sessionAuth.user.id} />;
}
