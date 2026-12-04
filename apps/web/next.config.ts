import path from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import type { NextConfig } from "next";

const repoRoot = path.join(__dirname, "../..");

// Monorepo: o Next só lê .env da pasta da app (apps/web). Também lemos o .env.local/.env
// da raiz, sem sobrescrever o que já existe: apps/web e variáveis do sistema têm prioridade.
for (const file of [".env.local", ".env"]) {
  const full = path.join(repoRoot, file);
  if (!existsSync(full)) continue;
  for (const [key, value] of Object.entries(parseEnv(readFileSync(full, "utf8")))) {
    if (process.env[key] === undefined && value !== undefined) process.env[key] = value;
  }
}

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  transpilePackages: ["@freguesia/core", "@freguesia/infra"],
  turbopack: {
    // Monorepo: a raiz é a pasta com o pnpm-lock.yaml.
    root: repoRoot,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
