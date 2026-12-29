"use client";

import type { FormEvent } from "react";
import { Plus, RefreshCw } from "lucide-react";
import { LANGUAGES } from "@/lib/languages";
import { CustomSelect } from "@/components/ui/CustomSelect";
import type { GithubSourceDTO, LanguageId } from "@/lib/types";

interface AskConfirmOpts {
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void> | void;
}

interface AdminSourcesTabProps {
  sources: GithubSourceDTO[];
  cacheCount: number;
  srcLang: LanguageId;
  srcRepo: string;
  srcBranch: string;
  srcPrefix: string;
  testPreview: { repo: string; filePath: string; code: string } | null;
  onSrcLangChange: (lang: LanguageId) => void;
  onSrcRepoChange: (repo: string) => void;
  onSrcBranchChange: (branch: string) => void;
  onSrcPrefixChange: (prefix: string) => void;
  onAddSource: (e: FormEvent) => void;
  onClearCache: () => Promise<void> | void;
  onClosePreview: () => void;
  onToggleSource: (source: GithubSourceDTO) => Promise<void> | void;
  onTestSource: (source: GithubSourceDTO) => void;
  onDeleteSource: (source: GithubSourceDTO) => Promise<void> | void;
  askConfirm: (opts: AskConfirmOpts) => void;
}

export function AdminSourcesTab({
  sources,
  cacheCount,
  srcLang,
  srcRepo,
  srcBranch,
  srcPrefix,
  testPreview,
  onSrcLangChange,
  onSrcRepoChange,
  onSrcBranchChange,
  onSrcPrefixChange,
  onAddSource,
  onClearCache,
  onClosePreview,
  onToggleSource,
  onTestSource,
  onDeleteSource,
  askConfirm,
}: AdminSourcesTabProps) {
  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-medium text-[var(--text)]">Add open-source repository</h2>
            <p className="text-xs text-[var(--sub)] mt-0.5 tabular-nums">
              {sources.length} repositories configured
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              askConfirm({
                title: "Clear snippet cache?",
                description: `Remove all ${cacheCount} cached GitHub snippets from D1. Fresh snippets will be fetched as needed.`,
                confirmLabel: "Clear cache",
                danger: true,
                onConfirm: onClearCache,
              })
            }
            className="tc-btn-subtle bg-[var(--bg)] text-xs py-1.5 px-3"
          >
            <RefreshCw size={14} strokeWidth={1.75} />
            <span className="tabular-nums">Clear cache ({cacheCount})</span>
          </button>
        </div>

        <form
          onSubmit={onAddSource}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[148px_1fr_112px_1fr_auto] gap-3"
        >
          <CustomSelect
            ariaLabel="GitHub source language"
            value={srcLang}
            searchable
            searchPlaceholder="Search language"
            onChange={(v) => onSrcLangChange(v as LanguageId)}
            options={LANGUAGES.map((l) => ({ value: l.id, label: l.name }))}
          />
          <input
            type="text"
            placeholder="owner/repo"
            value={srcRepo}
            onChange={(e) => onSrcRepoChange(e.target.value)}
            required
            className="tc-input bg-[var(--bg)] text-xs"
          />
          <input
            type="text"
            placeholder="Branch"
            value={srcBranch}
            onChange={(e) => onSrcBranchChange(e.target.value)}
            className="tc-input bg-[var(--bg)] text-xs"
          />
          <input
            type="text"
            placeholder="Path prefix (optional)"
            value={srcPrefix}
            onChange={(e) => onSrcPrefixChange(e.target.value)}
            className="tc-input bg-[var(--bg)] text-xs"
          />
          <button type="submit" className="tc-btn-primary text-xs py-2 px-3.5">
            <Plus size={14} strokeWidth={1.75} />
            <span>Add</span>
          </button>
        </form>
      </div>

      {testPreview && (
        <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--main)]/40 p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-[var(--main)] truncate">
              Preview: {testPreview.repo} / {testPreview.filePath}
            </span>
            <button
              type="button"
              onClick={onClosePreview}
              className="text-xs text-[var(--sub)] hover:text-[var(--text)] cursor-pointer shrink-0"
            >
              Close
            </button>
          </div>
          <pre className="p-3 rounded-lg bg-[var(--bg)] text-[0.75rem] text-[var(--text)] overflow-x-auto leading-relaxed">
            {testPreview.code}
          </pre>
        </div>
      )}

      <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="text-[var(--sub)] border-b border-[var(--bg)]">
              <th className="py-3 px-4 font-normal">Language</th>
              <th className="py-3 px-4 font-normal">Repository</th>
              <th className="py-3 px-4 font-normal">Branch</th>
              <th className="py-3 px-4 font-normal">Prefix</th>
              <th className="py-3 px-4 font-normal">Status</th>
              <th className="py-3 px-4 font-normal text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {sources.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-[var(--sub)]">
                  No GitHub sources added yet
                </td>
              </tr>
            ) : (
              sources.map((s) => (
                <tr key={s.id} className="border-b border-[var(--bg)]/60 last:border-b-0 hover:bg-[var(--bg)]/35 transition-colors">
                  <td className="py-2.5 px-4 text-[var(--main)]">{s.language}</td>
                  <td className="py-2.5 px-4 text-[var(--text)]">{s.repo}</td>
                  <td className="py-2.5 px-4 text-[var(--sub)]">{s.branch}</td>
                  <td className="py-2.5 px-4 text-[var(--sub)]">{s.pathPrefix || "/"}</td>
                  <td className="py-2.5 px-4">
                    <button
                      type="button"
                      onClick={() => void onToggleSource(s)}
                      className={`text-[0.68rem] px-2 py-0.5 rounded cursor-pointer transition-colors ${
                        s.isActive
                          ? "bg-[var(--main)]/15 text-[var(--main)]"
                          : "bg-[var(--bg)] text-[var(--sub)]"
                      }`}
                    >
                      {s.isActive ? "active" : "disabled"}
                    </button>
                  </td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onTestSource(s)}
                        className="text-[var(--sub)] hover:text-[var(--main)] cursor-pointer transition-colors"
                      >
                        Test
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          askConfirm({
                            title: `Delete source ${s.repo}?`,
                            description: `Remove ${s.repo} (${s.language}) from the GitHub snippet pool.`,
                            confirmLabel: "Delete source",
                            danger: true,
                            onConfirm: () => onDeleteSource(s),
                          })
                        }
                        className="text-[var(--sub)] hover:text-[var(--error)] cursor-pointer transition-colors"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
