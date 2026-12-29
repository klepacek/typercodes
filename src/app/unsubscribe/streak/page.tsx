import { Suspense } from "react";
import type { Metadata } from "next";
import { StreakUnsubscribeClient } from "@/components/StreakUnsubscribeClient";

export const metadata: Metadata = {
  title: "Unsubscribe from streak emails",
  description: "Manage streak reminder email preferences on typer.codes.",
};

export default function StreakUnsubscribePage() {
  return (
    <Suspense
      fallback={
        <div className="w-full max-w-md mx-auto py-16 px-4 text-sm text-[var(--sub)]">
          Loading...
        </div>
      }
    >
      <StreakUnsubscribeClient />
    </Suspense>
  );
}
