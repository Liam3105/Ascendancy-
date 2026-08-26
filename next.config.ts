import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allows an isolated verification build while a local dev server is using .next.
  distDir: process.env.NEXT_BUILD_DIST_DIR ?? ".next",
  reactStrictMode: true,
  typedRoutes: true,
  images: { remotePatterns: [] },
};

export default nextConfig;
