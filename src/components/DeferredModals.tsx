"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useApp } from "./AppContext";

const CommandPalette = dynamic(
  () => import("./CommandPalette").then((m) => m.CommandPalette),
  { ssr: false }
);
const NotificationDrawer = dynamic(
  () => import("./NotificationDrawer").then((m) => m.NotificationDrawer),
  { ssr: false }
);
const SupportModal = dynamic(
  () => import("./SupportModal").then((m) => m.SupportModal),
  { ssr: false }
);
const ChangelogModal = dynamic(
  () => import("./ChangelogModal").then((m) => m.ChangelogModal),
  { ssr: false }
);

export function DeferredModals() {
  const { paletteOpen, drawerOpen, supportOpen, changelogOpen } = useApp();
  const [mountPalette, setMountPalette] = useState(false);
  const [mountDrawer, setMountDrawer] = useState(false);
  const [mountSupport, setMountSupport] = useState(false);
  const [mountChangelog, setMountChangelog] = useState(false);

  useEffect(() => {
    if (paletteOpen) setMountPalette(true);
  }, [paletteOpen]);

  useEffect(() => {
    if (drawerOpen) setMountDrawer(true);
  }, [drawerOpen]);

  useEffect(() => {
    if (supportOpen) setMountSupport(true);
  }, [supportOpen]);

  useEffect(() => {
    if (changelogOpen) setMountChangelog(true);
  }, [changelogOpen]);

  return (
    <>
      {mountPalette && <CommandPalette />}
      {mountDrawer && <NotificationDrawer />}
      {mountSupport && <SupportModal />}
      {mountChangelog && <ChangelogModal />}
    </>
  );
}
