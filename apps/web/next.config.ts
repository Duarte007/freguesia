import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // payment receipts (up to 4 MB, under the 4.5 MB Vercel request limit) are uploaded through Server Actions
    serverActions: { bodySizeLimit: "6mb" },
  },
  transpilePackages: ["@freguesia/core", "@freguesia/infra"],
  turbopack: {
    // Monorepo: a raiz é a pasta com o pnpm-lock.yaml.
    root: path.join(__dirname, "../.."),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
