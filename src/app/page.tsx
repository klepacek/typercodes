import { TypingTest } from "@/components/TypingTest";
import { getSiteSettings } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { Wrench } from "lucide-react";

export default async function HomePage() {
  const [settings, user] = await Promise.all([
    Promise.resolve(getSiteSettings()),
    getCurrentUser(),
  ]);

  if (settings.maintenanceMode && user?.role !== "admin") {
    return (
      <div className="max-w-md mx-auto text-center py-20 flex flex-col items-center gap-4">
        <Wrench size={32} className="text-[var(--main)]" />
        <h1 className="text-xl font-medium text-[var(--text)]">under maintenance</h1>
        <p className="text-sm text-[var(--sub)] leading-relaxed">
          typer.codes is getting a quick update. Check back in a few minutes.
        </p>
      </div>
    );
  }

  return <TypingTest />;
}
