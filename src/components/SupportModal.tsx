"use client";

import { useEffect, useState } from "react";
import { Check, HandCoins, Mail, Share2, Star } from "lucide-react";
import { useApp } from "./AppContext";

export function SupportModal() {
  const { supportOpen, setSupportOpen, siteSettings } = useApp();
  const [rendered, setRendered] = useState(false);
  const [closing, setClosing] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (supportOpen) {
      setRendered(true);
      setClosing(false);
    } else if (rendered) {
      setClosing(true);
      const id = window.setTimeout(() => {
        setRendered(false);
        setClosing(false);
      }, 140);
      const rawDonateUrl = siteSettings.donationUrl?.trim() || "";
  const isExternalDonate = /^https?:\/\//i.test(rawDonateUrl);
  const donateHref = rawDonateUrl || "mailto:vojtechklep@gmail.com?subject=Donating%20to%20typer.codes";

  return () => window.clearTimeout(id);
    }
  }, [supportOpen, rendered]);

  if (!rendered) return null;

  const handleClose = () => setSupportOpen(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText("https://typer.codes");
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const rawDonateUrl = siteSettings.donationUrl?.trim() || "";
  const isExternalDonate = /^https?:\/\//i.test(rawDonateUrl);
  const donateHref = rawDonateUrl || "mailto:vojtechklep@gmail.com?subject=Donating%20to%20typer.codes";

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/65 ${
        closing ? "tc-modal-backdrop-out" : "tc-modal-backdrop"
      }`}
      onMouseDown={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Support typer.codes"
        className={`w-full max-w-[780px] rounded-2xl bg-[var(--bg)] border-[3px] border-[var(--bg-alt)] shadow-[0_24px_70px_rgba(0,0,0,0.55)] p-7 sm:p-9 flex flex-col gap-6 ${
          closing ? "tc-modal-panel-out" : "tc-modal-panel"
        }`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col gap-2.5">
          <h2 className="text-[1.65rem] font-normal text-[var(--sub)] leading-tight">
            Support typer.codes
          </h2>
          <p className="text-[0.94rem] text-[var(--text)] leading-relaxed">
            Thank you so much for thinking about supporting this project. It would not be possible
            without you and your continued support. <span aria-hidden="true">♥</span>
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <a
            href="https://github.com/klepacek/typercodes"
            target="_blank"
            rel="noreferrer"
            className="tc-mt-btn flex-col gap-3 py-6 px-3 rounded-xl text-[0.86rem]"
          >
            <Star size={28} strokeWidth={2.1} />
            <span>Star on GitHub</span>
          </a>

          <a
            href={donateHref}
            target={isExternalDonate ? "_blank" : undefined}
            rel={isExternalDonate ? "noopener noreferrer" : undefined}
            className="tc-mt-btn flex-col gap-3 py-6 px-3 rounded-xl text-[0.86rem]"
          >
            <HandCoins size={28} strokeWidth={2.1} />
            <span>Donate</span>
          </a>

          <button
            type="button"
            onClick={handleCopy}
            className="tc-mt-btn flex-col gap-3 py-6 px-3 rounded-xl text-[0.86rem]"
          >
            {copied ? (
              <Check size={28} strokeWidth={2.2} />
            ) : (
              <Share2 size={28} strokeWidth={2.1} />
            )}
            <span>{copied ? "Copied" : "Share Link"}</span>
          </button>

          <a
            href="mailto:vojtechklep@gmail.com"
            className="tc-mt-btn flex-col gap-3 py-6 px-3 rounded-xl text-[0.86rem]"
          >
            <Mail size={28} strokeWidth={2.1} />
            <span>Contact</span>
          </a>
        </div>
      </div>
    </div>
  );
}
