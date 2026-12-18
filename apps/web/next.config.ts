import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@van-hai/shared", "@van-hai/game-data"],
};

export default nextConfig;
