import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Needed for child_process in API routes (Node.js runtime)
  serverExternalPackages: [],
};

export default nextConfig;
