import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "typer.codes",
    short_name: "typer.codes",
    description: "Free minimalist typing test for developers across 40 programming languages with procedural & live GitHub code, Syntax DNA drills, and live 1v1 races.",
    start_url: "/",
    display: "standalone",
    background_color: "#323437",
    theme_color: "#e2b714",
    icons: [
      {
        src: "/favicon-48x48.png",
        sizes: "48x48",
        type: "image/png",
      },
      {
        src: "/favicon-192x192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
