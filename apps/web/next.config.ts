import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Repo đã có AGENTS.md gốc do dự án quản lý; tắt bản Next tự sinh trong apps/web.
  agentRules: false,
  experimental: {
    // Tắt block agent-upgrade mà next dev ghi vào apps/web/AGENTS.md.
    agentUpgrade: false,
  },
  transpilePackages: ["@van-hai/shared", "@van-hai/game-data"],
};

export default nextConfig;
