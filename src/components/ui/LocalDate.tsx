"use client";

import { useEffect, useState } from "react";

interface LocalDateProps {
  iso: string;
  format?: "date" | "datetime" | "time";
  className?: string;
}

function formatFallbackUtc(iso: string, format: "date" | "datetime" | "time"): string {
  if (!iso) return "—";
  if (format === "time") return iso.slice(11, 16) || "—";
  if (format === "datetime") return `${iso.slice(0, 10)} ${iso.slice(11, 16)}`.trim();
  return iso.slice(0, 10);
}

function formatInBrowserLocal(iso: string, format: "date" | "datetime" | "time"): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return formatFallbackUtc(iso, format);
  if (format === "time") {
    return d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  }
  if (format === "datetime") {
    return d.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function LocalDate({ iso, format = "date", className }: LocalDateProps) {
  const [label, setLabel] = useState<string>(() => formatFallbackUtc(iso, format));

  useEffect(() => {
    setLabel(formatInBrowserLocal(iso, format));
  }, [iso, format]);

  return (
    <span className={className} suppressHydrationWarning>
      {label}
    </span>
  );
}
