"use client";

import {
  Atom,
  Award,
  Bug,
  Code2,
  Cpu,
  Crown,
  Flame,
  Gem,
  Heart,
  Infinity as InfinityIcon,
  Orbit,
  Rocket,
  Shield,
  Sparkles,
  Sprout,
  Star,
  Swords,
  Tag,
  Terminal,
  Trophy,
  Wrench,
  Zap,
} from "lucide-react";
import { describeUserTag, type UserTagIconKind } from "@/lib/gamification";
import { CustomTooltip } from "./ui/CustomTooltip";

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
    case "gem":
      return <Gem {...props} />;
    case "sparkles":
      return <Sparkles {...props} />;
    case "orbit":
      return <Orbit {...props} />;
    case "atom":
      return <Atom {...props} />;
    case "infinity":
      return <InfinityIcon {...props} />;
    case "trophy":
      return <Trophy {...props} />;
    case "swords":
      return <Swords {...props} />;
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
  description,
  title: _legacyTitle,
  rgb = false,
}: {
  label: string;
  icon?: UserTagIconKind;
  size?: "sm" | "md";
  description?: string;
  title?: string;
  rgb?: boolean;
}) {
  const iconSize = size === "md" ? 12 : 11;
  const colorCls = rgb ? "tc-rgb-tag" : "bg-[var(--main)] text-[var(--bg)] font-medium";
  const cls =
    size === "md"
      ? `inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] ${colorCls} text-[0.72rem] leading-none tracking-[-0.01em] whitespace-nowrap shrink-0 cursor-default`
      : `inline-flex items-center gap-1 px-2 py-[3px] rounded-[5px] ${colorCls} text-[0.68rem] leading-none tracking-[-0.01em] whitespace-nowrap shrink-0 cursor-default`;

  const { heading, detail } = describeUserTag({ label, rgb, description });

  return (
    <CustomTooltip heading={heading} detail={detail}>
      <span className={cls}>
        <TagIcon kind={icon} size={iconSize} />
        <span>{label}</span>
      </span>
    </CustomTooltip>
  );
}
