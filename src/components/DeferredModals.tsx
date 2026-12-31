"use client";

import dynamic from "next/dynamic";
import { useApp } from "./AppContext";
import { CommandPalette } from "./CommandPalette";
import { NotificationDrawer } from "./NotificationDrawer";
import { SupportModal } from "./SupportModal";
import { ChangelogModal } from "./ChangelogModal";

const PartnerThemeInspector = dynamic(
  () => import("./PartnerThemeInspector").then((m) => m.PartnerThemeInspector),
  { ssr: false }
);

export function DeferredModals() {
  const { partnerLiveEditor } = useApp();

  return (
    <>
      <CommandPalette />
      <NotificationDrawer />
      <SupportModal />
      <ChangelogModal />
      {partnerLiveEditor?.active ? <PartnerThemeInspector /> : null}
    </>
  );
}
