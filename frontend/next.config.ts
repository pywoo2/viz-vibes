import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: 'standalone',
  // The 2026 AI in review game is a static page in public/2026
  async rewrites() {
    return [
      { source: '/2026', destination: '/2026/index.html' },
      // Puppy days: a standalone fullscreen game in public/puppy-days
      { source: '/puppy-days', destination: '/puppy-days/index.html' },
      { source: '/puppy-days/', destination: '/puppy-days/index.html' },
      // Blog posts built as standalone pages in public/blog
      { source: '/blog/agent-voice', destination: '/blog/agent-voice/index.html' },
      { source: '/blog/agent-voice/', destination: '/blog/agent-voice/index.html' },
    ];
  },
};

export default nextConfig;
