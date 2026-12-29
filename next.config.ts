import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The sandbox preview is served from a proxied *.e2b.app host, not localhost.
  allowedDevOrigins: ["*.e2b.app", ".e2b.app", "localhost:3000"],
  // Server actions carry files now (the browser no longer uploads directly).
  experimental: {
    serverActions: { bodySizeLimit: "12mb" },
  },
  images: {
    formats: ["image/avif", "image/webp"],
    deviceSizes: [360, 420, 640, 900, 1200],
    // Catalogue images are immutable content — a re-crop gets a new path.
    // The default is 60 seconds, which re-optimises the same file constantly.
    minimumCacheTTL: 2678400, // 31 days
  },
  // Next compresses text responses by default (gzip); Vercel upgrades that to
  // brotli at the edge. Stated explicitly so nobody "optimises" it away.
  compress: true,
  async headers() {
    return [
      {
        // The worker must be re-fetched on every visit, or an old copy keeps serving
        // an old cache after a deploy. Scoped to the root because it is served from /.
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        // Same reasoning for the manifest: an installed app reads it on each launch.
        source: "/manifest.webmanifest",
        headers: [{ key: "Cache-Control", value: "public, max-age=0, must-revalidate" }],
      },
    ];
  },
};

export default nextConfig;
