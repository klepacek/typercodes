"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const CHUNK_ERR_RE =
  /Importing a module script failed|Failed to fetch dynamically imported module|error loading dynamically imported module|Loading chunk|ChunkLoadError|Unable to preload CSS/i;

function checkIsChunkError(error: Error | null | undefined): boolean {
  if (!error) return false;
  if (typeof window !== "undefined") {
    const fn = (window as unknown as { __tcIsChunkLoadError?: (e: unknown) => boolean })
      .__tcIsChunkLoadError;
    if (typeof fn === "function") {
      return fn(error);
    }
  }
  return error.name === "ChunkLoadError" || CHUNK_ERR_RE.test(error.message || "");
}

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [isChunkErr, setIsChunkErr] = useState(() => checkIsChunkError(error));

  useEffect(() => {
    const chunkErr = checkIsChunkError(error);
    setIsChunkErr(chunkErr);
    if (chunkErr && typeof window !== "undefined") {
      const recover = (window as unknown as { __tcRecoverChunkError?: (e: unknown) => boolean })
        .__tcRecoverChunkError;
      if (typeof recover === "function") {
        recover(error);
      }
    }
  }, [error]);

  if (isChunkErr) {
    return (
      <div className="max-w-md mx-auto py-20 text-center flex flex-col items-center gap-4">
        <div className="text-2xl font-medium text-[var(--main)]">
          site updated — reloading...
        </div>
        <p className="text-xs text-[var(--sub)] leading-relaxed">
          A new version of typer.codes was deployed while this tab was open. Reload to pick up the latest files.
        </p>
        <div className="flex items-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="tc-btn-primary text-xs"
          >
            reload page
          </button>
          <Link href="/" className="tc-btn-subtle text-xs">
            back to test
          </Link>
        </div>
      </div>
    );
  }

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
