import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: 'standalone',
  // The 2026 AI in review game is a static page in public/2026
  async rewrites() {
    return [{ source: '/2026', destination: '/2026/index.html' }];
  },
};

export default nextConfig;
