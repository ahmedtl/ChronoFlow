import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Emit a self-contained server bundle (.next/standalone) so the production
  // Docker image can run without the full node_modules tree. No effect on
  // `next dev` or a normal `next start`.
  output: "standalone",
};

export default nextConfig;
