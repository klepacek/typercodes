import type { Metadata } from "next";
import { ThemeStudio } from "@/components/ThemeStudio";

export const metadata: Metadata = {
  title: "Theme Studio",
  description: "Partner theme creator for typer.codes creators.",
};

export default function ThemeStudioPage() {
  return <ThemeStudio />;
}
