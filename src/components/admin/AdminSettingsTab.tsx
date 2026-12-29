"use client";

import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Ban,
  Flower2,
  Ghost,
  Heart,
  Plus,
  Snowflake,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { AdminMfaCard } from "@/components/AdminMfaCard";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { LANGUAGES } from "@/lib/languages";
import {
  formatMonthDay,
  getLocalMonthDay,
  getScheduledSeason,
  isValidMonthDay,
  resolveEffectiveSeason,
  SEASONS,
  SEASON_MAP,
} from "@/lib/seasons";
import { getSeasonalThemesFor, getVisibleThemes } from "@/lib/themes";
import {
  DEFAULT_SEASONAL_SCHEDULE,
  type LanguageId,
  type SeasonalSchedule,
  type SeasonId,
  type SiteSettingsDTO,
} from "@/lib/types";

type SettingsSubTab = "general" | "seasonal" | "languages" | "supporters" | "security";

interface AskConfirmOpts {
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void> | void;
}

interface AdminSettingsTabProps {
  settings: SiteSettingsDTO;
  scheduleDraft: SeasonalSchedule;
  onScheduleDraftChange: (
    next: SeasonalSchedule | ((prev: SeasonalSchedule) => SeasonalSchedule)
  ) => void;
  supporterDraft: string;
  onSupporterDraftChange: (v: string) => void;
  donationUrlDraft: string;
  onDonationUrlDraftChange: (v: string) => void;
  onSaveSettings: (patch: Partial<SiteSettingsDTO>) => Promise<void> | void;
  onNotify: (kind: "ok" | "err", msg: string) => void;
  askConfirm: (opts: AskConfirmOpts) => void;
}

const SEASON_ICON_PROPS = { size: 15, strokeWidth: 1.75 };

function renderSeasonIcon(id: SeasonId) {
  switch (id) {
    case "christmas":
      return <Snowflake {...SEASON_ICON_PROPS} />;
    case "new-year":
      return <Sparkles {...SEASON_ICON_PROPS} />;
    case "halloween":
      return <Ghost {...SEASON_ICON_PROPS} />;
    case "summer":
      return <Sun {...SEASON_ICON_PROPS} />;
    case "spring":
      return <Flower2 {...SEASON_ICON_PROPS} />;
    case "valentines":
      return <Heart {...SEASON_ICON_PROPS} />;
    case "none":
    default:
      return <Ban {...SEASON_ICON_PROPS} />;
  }
}

export function AdminSettingsTab({
  settings,
  scheduleDraft,
  onScheduleDraftChange,
  supporterDraft,
  onSupporterDraftChange,
  donationUrlDraft,
  onDonationUrlDraftChange,
  onSaveSettings,
  onNotify,
  askConfirm,
}: AdminSettingsTabProps) {
  const [subTab, setSubTab] = useState<SettingsSubTab>("general");

  const seasonal = settings.seasonal;
  const effectiveSeason = resolveEffectiveSeason(seasonal);
  const effectiveDef = effectiveSeason !== "none" ? SEASON_MAP[effectiveSeason] : null;
  const activeThemes = getSeasonalThemesFor(effectiveSeason);
  const scheduledOrder: Array<Exclude<SeasonId, "none">> = [
    "valentines",
    "spring",
    "summer",
    "halloween",
    "christmas",
    "new-year",
  ];
  const scheduledNow = getScheduledSeason(seasonal.schedule ?? DEFAULT_SEASONAL_SCHEDULE);

  const setSeasonField = (patch: Partial<SiteSettingsDTO["seasonal"]>) => {
    void onSaveSettings({
      seasonal: {
        ...seasonal,
        ...patch,
      },
    });
  };

  const handleSaveSchedule = () => {
    for (const sId of scheduledOrder) {
      const win = scheduleDraft[sId];
      if (!win || !isValidMonthDay(win.start) || !isValidMonthDay(win.end)) {
        onNotify("err", `Use MM-DD format (e.g. 12-15) for ${SEASON_MAP[sId].name}.`);
        return;
      }
    }
    setSeasonField({ schedule: scheduleDraft });
  };

  const handleResetSchedule = () => {
    const fresh: SeasonalSchedule = {
      valentines: { ...DEFAULT_SEASONAL_SCHEDULE.valentines },
      spring: { ...DEFAULT_SEASONAL_SCHEDULE.spring },
      summer: { ...DEFAULT_SEASONAL_SCHEDULE.summer },
      halloween: { ...DEFAULT_SEASONAL_SCHEDULE.halloween },
      christmas: { ...DEFAULT_SEASONAL_SCHEDULE.christmas },
      "new-year": { ...DEFAULT_SEASONAL_SCHEDULE["new-year"] },
    };
    onScheduleDraftChange(fresh);
    setSeasonField({ schedule: fresh });
  };

  const featureToggles: Array<{
    key: keyof Pick<
      SiteSettingsDTO["seasonal"],
      | "limitedThemes"
      | "ambientEffects"
      | "festiveConfetti"
      | "headerBadge"
      | "seasonalSnippets"
    >;
    label: string;
    desc: string;
  }> = [
    {
      key: "limitedThemes",
      label: "Limited seasonal themes",
      desc: "Unlock exclusive themes for this season across settings and palette",
    },
    {
      key: "ambientEffects",
      label: "Ambient background effects",
      desc: effectiveDef
        ? `Subtle ${effectiveDef.ambientLabel} (auto-pauses while typing)`
        : "Subtle seasonal artwork that pauses while typing",
    },
    {
      key: "festiveConfetti",
      label: "Festive PB confetti",
      desc: "Use seasonal colors when players hit a new personal best",
    },
    {
      key: "headerBadge",
      label: "Seasonal logo topper",
      desc: "Add a seasonal hat or emblem onto the typer.codes logo",
    },
    {
      key: "seasonalSnippets",
      label: "Seasonal code snippets",
      desc: "Blend themed identifiers and comments into procedural snippets",
    },
  ];

  const subTabs: Array<{ id: SettingsSubTab; label: string }> = [
    { id: "general", label: "General" },
    { id: "seasonal", label: "Seasonal" },
    { id: "languages", label: `Languages (${settings.enabledLanguages.length})` },
    { id: "supporters", label: `Supporters (${(settings.supporters ?? []).length})` },
    { id: "security", label: "Security & 2FA" },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* Sub-tab bar */}
      <div className="flex items-center gap-1 bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-1 rounded-lg w-fit max-w-full overflow-x-auto tc-no-scrollbar text-xs">
        {subTabs.map((st) => (
          <button
            key={st.id}
            type="button"
            onClick={() => setSubTab(st.id)}
            className={`px-3 h-7 rounded-md cursor-pointer transition-colors whitespace-nowrap tabular-nums ${
              subTab === st.id
                ? "bg-[var(--bg)] text-[var(--main)] font-medium"
                : "text-[var(--sub)] hover:text-[var(--text)]"
            }`}
          >
            {st.label}
          </button>
        ))}
      </div>

      {/* GENERAL */}
      {subTab === "general" && (
        <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-5 sm:p-6 flex flex-col gap-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              {
                key: "maintenanceMode" as const,
                label: "Maintenance mode",
                desc: "Lock the entire website for non-admin visitors (keeps /login open)",
              },
              {
                key: "registrationOpen" as const,
                label: "Allow registrations",
                desc: "Let new developers create accounts",
              },
              {
                key: "bannerEnabled" as const,
                label: "Top announcement banner",
                desc: "Globally show or hide active banners",
              },
              {
                key: "githubFetcherEnabled" as const,
                label: "Live GitHub fetcher",
                desc: "Allow fetching snippets from GitHub repositories",
              },
            ].map((item) => (
              <div
                key={item.key}
                className="rounded-lg bg-[var(--bg)] p-4 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="text-sm text-[var(--text)]">{item.label}</div>
                  <div className="text-xs text-[var(--sub)] mt-0.5">{item.desc}</div>
                </div>
                <button
                  type="button"
                  onClick={() => void onSaveSettings({ [item.key]: !settings[item.key] })}
                  className={`px-3 py-1.5 rounded text-xs cursor-pointer shrink-0 transition-colors ${
                    settings[item.key]
                      ? "bg-[var(--main)] text-[var(--bg-alt)] font-semibold"
                      : "bg-[var(--bg-alt)] text-[var(--sub)]"
                  }`}
                >
                  {settings[item.key] ? "on" : "off"}
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[var(--bg)]">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-[var(--sub)]">Default language</label>
              <CustomSelect
                ariaLabel="Default site language"
                value={settings.defaultLanguage}
                searchable
                searchPlaceholder="Search language"
                onChange={(v) => void onSaveSettings({ defaultLanguage: v as LanguageId })}
                options={LANGUAGES.map((l) => ({ value: l.id, label: l.name }))}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-[var(--sub)]">Default theme</label>
              <CustomSelect
                ariaLabel="Default site theme"
                value={settings.defaultTheme}
                searchable
                searchPlaceholder="Search theme"
                onChange={(v) => void onSaveSettings({ defaultTheme: v })}
                options={getVisibleThemes(settings.seasonal).map((t) => ({
                  value: t.id,
                  label: t.season ? `${t.name} (limited)` : t.name,
                  swatch: [t.bg, t.main, t.text] as [string, string, string],
                }))}
              />
            </div>
          </div>

          {/* Support / Donation URL */}
          <div className="pt-4 border-t border-[var(--bg)] flex flex-col gap-2.5">
            <div className="text-sm text-[var(--text)]">Support / donation URL</div>
            <p className="text-xs text-[var(--sub)]">
              Used by the donate button in the support modal. Leave blank to fall back to email (vojtechklep@gmail.com).
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                maxLength={300}
                value={donationUrlDraft}
                onChange={(e) => onDonationUrlDraftChange(e.target.value)}
                placeholder={settings.donationUrl || "https://hcb.hackclub.com/... or https://ko-fi.com/..."}
                className="tc-input bg-[var(--bg)] text-xs py-2 flex-1 min-w-[220px]"
              />
              <button
                type="button"
                onClick={() => void onSaveSettings({ donationUrl: donationUrlDraft.trim() })}
                className="tc-btn-primary text-xs py-2 px-4"
              >
                Save URL
              </button>
              {settings.donationUrl && (
                <button
                  type="button"
                  onClick={() => {
                    onDonationUrlDraftChange("");
                    void onSaveSettings({ donationUrl: "" });
                  }}
                  className="tc-btn-subtle bg-[var(--bg)] text-xs py-2 px-3.5"
                >
                  Clear
                </button>
              )}
            </div>
            {settings.donationUrl && (
              <div className="text-[0.7rem] text-[var(--sub)]">
                Active link: <span className="text-[var(--main)] break-all">{settings.donationUrl}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SEASONAL */}
      {subTab === "seasonal" && (
        <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-5 sm:p-6 flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-[var(--text)]">Seasonal events</span>
                <span className={`text-xs ${effectiveDef ? "text-[var(--main)]" : "text-[var(--sub)]"}`}>
                  {seasonal.autoSchedule
                    ? effectiveDef
                      ? `auto (${effectiveDef.name})`
                      : "auto (none today)"
                    : effectiveDef
                    ? effectiveDef.name
                    : "off"}
                </span>
              </div>
              <p className="text-xs text-[var(--sub)] mt-0.5">
                Enable limited themes, ambient effects, festive confetti, and seasonal code snippets.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSeasonField({ autoSchedule: !seasonal.autoSchedule })}
                className={`px-3 py-1.5 rounded text-xs cursor-pointer transition-colors ${
                  seasonal.autoSchedule
                    ? "bg-[var(--main)] text-[var(--bg-alt)] font-semibold"
                    : "bg-[var(--bg)] text-[var(--sub)] hover:text-[var(--text)]"
                }`}
              >
                Auto-schedule: {seasonal.autoSchedule ? "on" : "off"}
              </button>
              {!seasonal.autoSchedule && effectiveDef && (
                <button
                  type="button"
                  onClick={() => setSeasonField({ activeSeason: "none", autoSchedule: false })}
                  className="tc-btn-subtle bg-[var(--bg)] text-xs px-3 py-1.5"
                >
                  Turn off
                </button>
              )}
            </div>
          </div>

          {/* Season selector */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            <button
              type="button"
              onClick={() => setSeasonField({ activeSeason: "none", autoSchedule: false })}
              className={`rounded-lg p-3 text-left flex flex-col gap-1.5 cursor-pointer transition-colors ${
                !seasonal.autoSchedule && effectiveSeason === "none"
                  ? "bg-[var(--bg)] ring-2 ring-[var(--main)] text-[var(--main)]"
                  : "bg-[var(--bg)]/70 hover:bg-[var(--bg)] text-[var(--sub)] hover:text-[var(--text)]"
              }`}
            >
              <div className="flex items-center justify-between gap-1">{renderSeasonIcon("none")}</div>
              <div className="text-xs font-medium leading-tight">off</div>
              <div className="text-[0.66rem] text-[var(--sub)] leading-tight">standard site</div>
            </button>

            {SEASONS.map((s) => {
              const selected = effectiveSeason === s.id;
              const sThemes = getSeasonalThemesFor(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSeasonField({ activeSeason: s.id, autoSchedule: false })}
                  className={`rounded-lg p-3 text-left flex flex-col gap-1.5 cursor-pointer transition-colors ${
                    selected
                      ? "bg-[var(--bg)] ring-2 ring-[var(--main)] text-[var(--main)]"
                      : "bg-[var(--bg)]/70 hover:bg-[var(--bg)] text-[var(--text)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span style={{ color: selected ? "var(--main)" : s.accent }}>
                      {renderSeasonIcon(s.id)}
                    </span>
                    <span className="flex items-center gap-0.5">
                      {sThemes.slice(0, 3).map((t) => (
                        <span
                          key={t.id}
                          style={{ backgroundColor: t.main }}
                          className="w-2 h-2 rounded-full"
                        />
                      ))}
                    </span>
                  </div>
                  <div className="text-xs font-medium leading-tight truncate flex items-center gap-1">
                    <span className="truncate">{s.name}</span>
                    {selected && seasonal.autoSchedule && (
                      <span className="text-[0.6rem] text-[var(--main)] shrink-0">auto</span>
                    )}
                  </div>
                  <div className="text-[0.66rem] text-[var(--sub)] leading-tight tabular-nums">
                    {sThemes.length} themes
                  </div>
                </button>
              );
            })}
          </div>

          {/* Recurring Auto-Schedule editor */}
          {seasonal.autoSchedule && (
            <div className="rounded-lg bg-[var(--bg)] p-4 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-medium text-[var(--text)]" suppressHydrationWarning>
                    Automatic schedule (today {formatMonthDay(getLocalMonthDay())})
                  </div>
                  <div className="text-[0.68rem] text-[var(--sub)] mt-0.5">
                    Recurs every year using MM-DD dates in your local calendar. Year-wrap windows like 12-30 to 01-04 are supported.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    askConfirm({
                      title: "Reset seasonal schedule?",
                      description:
                        "Replace all custom MM-DD seasonal windows with the recommended calendar.",
                      confirmLabel: "Reset schedule",
                      danger: false,
                      onConfirm: handleResetSchedule,
                    })
                  }
                  className="tc-btn-subtle text-[0.7rem] px-2.5 py-1"
                >
                  Reset to recommended
                </button>
              </div>

              <div className="flex flex-col gap-2">
                {scheduledOrder.map((sId) => {
                  const def = SEASON_MAP[sId];
                  const draftWin = scheduleDraft[sId] ?? DEFAULT_SEASONAL_SCHEDULE[sId];
                  const savedWin = seasonal.schedule?.[sId] ?? DEFAULT_SEASONAL_SCHEDULE[sId];
                  const isToday = scheduledNow === sId;
                  const rangeLabel =
                    isValidMonthDay(draftWin.start) && isValidMonthDay(draftWin.end)
                      ? `${formatMonthDay(draftWin.start)} – ${formatMonthDay(draftWin.end)}`
                      : "invalid date";
                  return (
                    <div
                      key={sId}
                      className="flex flex-wrap items-center justify-between gap-3 py-2 border-b border-[var(--bg-alt)] last:border-b-0"
                    >
                      <div className="flex items-center gap-2 min-w-[140px]">
                        <span style={{ color: def.accent }}>{renderSeasonIcon(sId)}</span>
                        <span className="text-xs text-[var(--text)]">{def.name}</span>
                        {isToday && (
                          <span className="text-[0.68rem] text-[var(--main)] leading-none">
                            active
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          maxLength={5}
                          aria-label={`${def.name} start MM-DD`}
                          value={draftWin.start}
                          onChange={(e) =>
                            onScheduleDraftChange((prev) => ({
                              ...prev,
                              [sId]: { ...draftWin, start: e.target.value },
                            }))
                          }
                          placeholder="MM-DD"
                          className="tc-input bg-[var(--bg-alt)] text-xs py-1 px-2 w-[74px] text-center tabular-nums"
                        />
                        <span className="text-xs text-[var(--sub)]">to</span>
                        <input
                          type="text"
                          maxLength={5}
                          aria-label={`${def.name} end MM-DD`}
                          value={draftWin.end}
                          onChange={(e) =>
                            onScheduleDraftChange((prev) => ({
                              ...prev,
                              [sId]: { ...draftWin, end: e.target.value },
                            }))
                          }
                          placeholder="MM-DD"
                          className="tc-input bg-[var(--bg-alt)] text-xs py-1 px-2 w-[74px] text-center tabular-nums"
                        />
                        <span className="text-[0.68rem] text-[var(--sub)] w-[108px] tabular-nums">
                          {rangeLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const nextEnabled = !savedWin.enabled;
                            const nextSchedule: SeasonalSchedule = {
                              ...scheduleDraft,
                              [sId]: { ...draftWin, enabled: nextEnabled },
                            };
                            onScheduleDraftChange(nextSchedule);
                            setSeasonField({ schedule: nextSchedule });
                          }}
                          className={`px-2.5 py-1 rounded text-[0.7rem] cursor-pointer shrink-0 transition-colors ${
                            savedWin.enabled
                              ? "bg-[var(--main)] text-[var(--bg-alt)] font-semibold"
                              : "bg-[var(--bg-alt)] text-[var(--sub)]"
                          }`}
                        >
                          {savedWin.enabled ? "on" : "off"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleSaveSchedule}
                  className="tc-btn-primary text-xs py-1.5 px-4"
                >
                  Save schedule
                </button>
              </div>
            </div>
          )}

          {/* Active season feature toggles */}
          {(seasonal.autoSchedule || effectiveDef) && (
            <div className="flex flex-col gap-4 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {featureToggles.map((item) => {
                  const enabled = seasonal[item.key];
                  return (
                    <div
                      key={item.key}
                      className="rounded-lg bg-[var(--bg)] p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[var(--text)]">{item.label}</div>
                        <div className="text-[0.68rem] text-[var(--sub)] leading-snug mt-0.5">
                          {item.desc}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSeasonField({ [item.key]: !enabled })}
                        className={`px-2.5 py-1 rounded text-[0.7rem] cursor-pointer shrink-0 transition-colors ${
                          enabled
                            ? "bg-[var(--main)] text-[var(--bg-alt)] font-semibold"
                            : "bg-[var(--bg-alt)] text-[var(--sub)]"
                        }`}
                      >
                        {enabled ? "on" : "off"}
                      </button>
                    </div>
                  );
                })}
              </div>

              {effectiveDef && (
                <div className="flex flex-col gap-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs text-[var(--sub)]">
                      Limited themes for {effectiveDef.name}
                    </span>
                    <span className="text-[0.68rem] text-[var(--sub)]">
                      {seasonal.limitedThemes ? "visible to all players" : "hidden (toggle on above)"}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {activeThemes.map((t) => {
                      const isDefault = settings.defaultTheme === t.id;
                      return (
                        <div
                          key={t.id}
                          className={`rounded-lg p-3 flex items-center justify-between gap-2 ${
                            isDefault ? "ring-2 ring-[var(--main)]" : "ring-1 ring-[var(--sub-alt)]/60"
                          }`}
                          style={{ backgroundColor: t.bgAlt, color: t.text }}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="flex items-center gap-1 shrink-0">
                              <span style={{ backgroundColor: t.main }} className="w-2.5 h-2.5 rounded-full" />
                              <span style={{ backgroundColor: t.sub }} className="w-2.5 h-2.5 rounded-full" />
                              <span style={{ backgroundColor: t.text }} className="w-2.5 h-2.5 rounded-full" />
                            </span>
                            <span className="text-xs truncate">{t.name}</span>
                          </div>
                          <button
                            type="button"
                            disabled={!seasonal.limitedThemes || isDefault}
                            onClick={() => void onSaveSettings({ defaultTheme: t.id })}
                            className={`px-2 py-1 rounded text-[0.66rem] shrink-0 transition-opacity ${
                              isDefault
                                ? "bg-black/25 font-medium cursor-default"
                                : "bg-black/20 hover:bg-black/35 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            }`}
                            style={{ color: t.main }}
                          >
                            {isDefault ? "site default" : "set default"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* LANGUAGES */}
      {subTab === "languages" && (
        <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-medium text-[var(--text)]">Enabled languages</h2>
              <p className="text-xs text-[var(--sub)] mt-0.5 tabular-nums">
                {settings.enabledLanguages.length} of {LANGUAGES.length} active on the site
              </p>
            </div>
            {settings.enabledLanguages.length < LANGUAGES.length && (
              <button
                type="button"
                onClick={() =>
                  void onSaveSettings({ enabledLanguages: LANGUAGES.map((l) => l.id) })
                }
                className="tc-btn-subtle bg-[var(--bg)] text-xs py-1.5 px-3"
              >
                Enable all
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {LANGUAGES.map((l) => {
              const enabled = settings.enabledLanguages.includes(l.id);
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    const next = enabled
                      ? settings.enabledLanguages.filter((x) => x !== l.id)
                      : [...settings.enabledLanguages, l.id];
                    if (next.length === 0) return;
                    void onSaveSettings({ enabledLanguages: next });
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                    enabled
                      ? "bg-[var(--main)] text-[var(--bg-alt)] font-semibold"
                      : "bg-[var(--bg)] text-[var(--sub)] hover:text-[var(--text)]"
                  }`}
                >
                  {l.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* SUPPORTERS */}
      {subTab === "supporters" && (
        <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h2 className="text-sm font-medium text-[var(--text)]">Supporters</h2>
              <p className="text-xs text-[var(--sub)] mt-0.5 tabular-nums">
                {(settings.supporters ?? []).length} listed on /about
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const name = supporterDraft.trim();
              if (!name) return;
              const current = settings.supporters ?? [];
              if (current.some((s) => s.toLowerCase() === name.toLowerCase())) {
                onNotify("err", "Supporter is already listed.");
                return;
              }
              onSupporterDraftChange("");
              void onSaveSettings({ supporters: [...current, name] });
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <input
              type="text"
              maxLength={60}
              value={supporterDraft}
              onChange={(e) => onSupporterDraftChange(e.target.value)}
              placeholder="Add supporter name"
              className="tc-input bg-[var(--bg)] text-xs py-2 flex-1 min-w-[200px]"
            />
            <button type="submit" className="tc-btn-primary text-xs py-2 px-4">
              <Plus size={14} strokeWidth={1.75} />
              <span>Add supporter</span>
            </button>
          </form>

          {(settings.supporters ?? []).length === 0 ? (
            <p className="text-xs text-[var(--sub)]">No supporters listed yet.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {(settings.supporters ?? []).map((name, idx, list) => (
                <div
                  key={`${name}-${idx}`}
                  className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--sub-alt)]/50 text-xs text-[var(--text)]"
                >
                  <span>{name}</span>
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => {
                      const next = [...list];
                      [next[idx - 1], next[idx]] = [next[idx]!, next[idx - 1]!];
                      void onSaveSettings({ supporters: next });
                    }}
                    title="Move earlier"
                    className="p-0.5 text-[var(--sub)] hover:text-[var(--text)] disabled:opacity-25 cursor-pointer"
                  >
                    <ArrowUp size={12} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === list.length - 1}
                    onClick={() => {
                      const next = [...list];
                      [next[idx + 1], next[idx]] = [next[idx]!, next[idx + 1]!];
                      void onSaveSettings({ supporters: next });
                    }}
                    title="Move later"
                    className="p-0.5 text-[var(--sub)] hover:text-[var(--text)] disabled:opacity-25 cursor-pointer"
                  >
                    <ArrowDown size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = list.filter((_, i) => i !== idx);
                      void onSaveSettings({ supporters: next });
                    }}
                    title={`Remove ${name}`}
                    className="p-0.5 text-[var(--sub)] hover:text-[var(--error)] cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SECURITY & 2FA */}
      {subTab === "security" && (
        <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-5 sm:p-6">
          <AdminMfaCard />
        </div>
      )}
    </div>
  );
}
