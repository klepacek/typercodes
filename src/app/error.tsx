"use client";

import Link from "next/link";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="max-w-md mx-auto py-20 text-center flex flex-col items-center gap-4">
      <div className="text-2xl font-medium text-[var(--error)]">something went wrong</div>
      <p className="text-xs text-[var(--sub)] leading-relaxed">
        {error?.message || "An unexpected error occurred while rendering this page."}
      </p>
      <div className="flex items-center gap-3 pt-1">
        <button type="button" onClick={reset} className="tc-btn-primary text-xs">
          try again
        </button>
        <Link href="/" className="tc-btn-subtle text-xs">
          back to test
        </Link>
      </div>
    </div>
  );
}
