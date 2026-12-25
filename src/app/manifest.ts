import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "typer.codes",
    short_name: "typer.codes",
    description: "Minimal typing test for developers across 14 programming languages.",
    start_url: "/",
    display: "standalone",
    background_color: "#323437",
    theme_color: "#e2b714",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
