import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    goRoutes: true,
  },
  serverExternalPackages: ["better-sqlite3", "ioredis"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
