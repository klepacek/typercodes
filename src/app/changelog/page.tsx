import type { Metadata } from "next";
import Link from "next/link";
import { GitBranch } from "lucide-react";
import { APP_VERSION, CHANGELOG_ENTRIES } from "@/lib/changelog";
import { ChangelogList } from "@/components/ChangelogList";

export const metadata: Metadata = {
  title: "changelog",
  description: "Detailed release notes, commit links, and developer changes for typer.codes.",
};

export default function ChangelogPage() {
  return (
    <div className="w-full max-w-[860px] mx-auto py-10 flex flex-col gap-8">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <GitBranch size={20} className="text-[var(--main)]" />
          <h1 className="text-2xl font-medium text-[var(--text)]">changelog</h1>
        </div>
        <span className="text-xs text-[var(--sub)] tabular-nums font-mono-code">
          current: {APP_VERSION}
        </span>
      </div>

      <ChangelogList entries={CHANGELOG_ENTRIES} />

      <div>
        <Link href="/" className="tc-btn-subtle text-xs">
          back to typing test
        </Link>
      </div>
    </div>
  );
}
