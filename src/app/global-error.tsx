"use client";

import { useEffect, useState } from "react";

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

export default function GlobalError({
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

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#24272b",
          color: "#e6eaef",
          fontFamily: "system-ui, -apple-system, sans-serif",
          padding: "24px",
        }}
      >
        <div
          style={{
            maxWidth: "420px",
            textAlign: "center",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "14px",
          }}
        >
          <div
            style={{
              fontSize: "22px",
              fontWeight: 500,
              color: isChunkErr ? "#58c9a5" : "#e06370",
            }}
          >
            {isChunkErr ? "site updated — reloading..." : "something went wrong"}
          </div>
          <p style={{ fontSize: "13px", color: "#8b95a2", margin: 0, lineHeight: 1.5 }}>
            {isChunkErr
              ? "A new version of typer.codes was deployed while this tab was open. Reload to continue."
              : error?.message || "An unexpected error occurred while rendering this page."}
          </p>
          <div style={{ display: "flex", gap: "10px", paddingTop: "6px" }}>
            <button
              type="button"
              onClick={() => (isChunkErr ? window.location.reload() : reset())}
              style={{
                backgroundColor: "#58c9a5",
                color: "#1c1f23",
                border: "none",
                borderRadius: "8px",
                padding: "9px 16px",
                fontSize: "13px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {isChunkErr ? "reload page" : "try again"}
            </button>
            <a
              href="/"
              style={{
                backgroundColor: "#1c1f23",
                color: "#e6eaef",
                textDecoration: "none",
                borderRadius: "8px",
                padding: "9px 16px",
                fontSize: "13px",
              }}
            >
              back to test
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
