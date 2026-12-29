"use client";

import { Download } from "lucide-react";

const EXPORT_SCOPES = [
  {
    scope: "config",
    title: "Site config",
    desc: "Settings, GitHub sources, and all announcements.",
  },
  {
    scope: "users",
    title: "Users (sanitized)",
    desc: "All accounts with roles, tags, bios, and achievements. Password hashes are excluded.",
  },
  {
    scope: "results",
    title: "Test results",
    desc: "Latest 2,000 test results with WPM, accuracy, modes, and flag status.",
  },
  {
    scope: "audit",
    title: "Audit logs",
    desc: "Latest 1,000 admin actions for review and record keeping.",
  },
] as const;

export function AdminBackupsPanel() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {EXPORT_SCOPES.map((item) => (
        <div
          key={item.scope}
          className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-5 flex flex-col justify-between gap-4"
        >
          <div className="flex flex-col gap-1">
            <h3 className="text-sm font-medium text-[var(--text)]">{item.title}</h3>
            <p className="text-xs text-[var(--sub)] leading-relaxed">{item.desc}</p>
          </div>
          <div>
            <a
              href={`/api/admin/export?scope=${item.scope}`}
              download
              className="tc-btn-subtle bg-[var(--bg)] inline-flex items-center gap-2 text-xs py-2 px-3.5"
            >
              <Download size={14} strokeWidth={1.75} />
              <span>Download JSON</span>
            </a>
          </div>
        </div>
      ))}
    </div>
  );
}
