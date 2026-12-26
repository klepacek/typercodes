"use client";

import { CommandPalette } from "./CommandPalette";
import { NotificationDrawer } from "./NotificationDrawer";
import { SupportModal } from "./SupportModal";
import { ChangelogModal } from "./ChangelogModal";

export function DeferredModals() {
  return (
    <>
      <CommandPalette />
      <NotificationDrawer />
      <SupportModal />
      <ChangelogModal />
    </>
  );
}
