import path from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // payment receipts (up to 4 MB, under the 4.5 MB Vercel request limit) are uploaded through Server Actions
    serverActions: { bodySizeLimit: "6mb" },
  },
  async headers() {
    // the service worker must update as soon as a new version ships
    return [{ source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] }];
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

export default createNextIntlPlugin("./src/i18n/request.ts")(nextConfig);
