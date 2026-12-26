import type { Metadata } from "next";
import { CollectionsBrowser } from "@/components/CollectionsBrowser";

export const metadata: Metadata = {
  title: "Snippet Collections",
  description:
    "Browse curated developer typing drill playlists and create custom shareable snippet collections on typer.codes.",
};

export default function CollectionsPage() {
  return <CollectionsBrowser />;
}
