"use client";

import {
  Award,
  Bug,
  Code2,
  Cpu,
  Crown,
  Flame,
  Heart,
  Rocket,
  Shield,
  Sprout,
  Star,
  Tag,
  Terminal,
  Wrench,
  Zap,
} from "lucide-react";
import type { UserTagIconKind } from "@/lib/gamification";

function TagIcon({ kind, size }: { kind: UserTagIconKind; size: number }) {
  const props = { size, strokeWidth: 2.25, className: "shrink-0" };
  switch (kind) {
    case "sprout":
      return <Sprout {...props} />;
    case "code":
      return <Code2 {...props} />;
    case "wrench":
      return <Wrench {...props} />;
    case "terminal":
      return <Terminal {...props} />;
    case "zap":
      return <Zap {...props} />;
    case "cpu":
      return <Cpu {...props} />;
    case "flame":
      return <Flame {...props} />;
    case "crown":
      return <Crown {...props} />;
    case "shield":
      return <Shield {...props} />;
    case "award":
      return <Award {...props} />;
    case "star":
      return <Star {...props} />;
    case "bug":
      return <Bug {...props} />;
    case "heart":
      return <Heart {...props} />;
    case "rocket":
      return <Rocket {...props} />;
    default:
      return <Tag {...props} />;
  }
}

export function UserTag({
  label,
  icon = "tag",
  size = "sm",
  title,
  rgb = false,
}: {
  label: string;
  icon?: UserTagIconKind;
  size?: "sm" | "md";
  title?: string;
  rgb?: boolean;
}) {
  const iconSize = size === "md" ? 12 : 11;
  const colorCls = rgb ? "tc-rgb-tag" : "bg-[var(--main)] text-[var(--bg)] font-medium";
  const cls =
    size === "md"
      ? `inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] ${colorCls} text-[0.72rem] leading-none tracking-[-0.01em] whitespace-nowrap shrink-0`
      : `inline-flex items-center gap-1 px-2 py-[3px] rounded-[5px] ${colorCls} text-[0.68rem] leading-none tracking-[-0.01em] whitespace-nowrap shrink-0`;

  return (
    <span className={cls} title={title || label}>
      <TagIcon kind={icon} size={iconSize} />
      <span>{label}</span>
    </span>
  );
}
