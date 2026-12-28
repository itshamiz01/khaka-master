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
  },
};

export default nextConfig;
