import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { AdminDashboard } from "@/components/AdminDashboard";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/admin");
  }
  if (user.role !== "admin") {
    return (
      <div className="max-w-md mx-auto py-20 text-center flex flex-col items-center gap-4">
        <ShieldAlert size={36} className="text-[var(--error)]" />
        <h1 className="text-xl font-medium text-[var(--text)]">access denied</h1>
        <p className="text-xs text-[var(--sub)] leading-relaxed">
          You are signed in as <span className="text-[var(--text)]">{user.username}</span>, which
          does not have admin privileges.
        </p>
        <Link href="/" className="tc-btn-subtle text-xs">
          back to typing test
        </Link>
      </div>
    );
  }

  return <AdminDashboard currentAdminId={user.id} />;
}
