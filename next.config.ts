import type { NextConfig } from "next";

const IMMUTABLE_CACHE = [
  {
    key: "Cache-Control",
    value: "public, max-age=31536000, immutable",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    return [
      { source: "/icon.svg", headers: IMMUTABLE_CACHE },
      { source: "/favicon-48x48.png", headers: IMMUTABLE_CACHE },
      { source: "/favicon-192x192.png", headers: IMMUTABLE_CACHE },
      { source: "/icon-512.png", headers: IMMUTABLE_CACHE },
      { source: "/chunk-load-recovery.js", headers: IMMUTABLE_CACHE },
    ];
  },
};

export default nextConfig;
