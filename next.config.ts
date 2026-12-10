import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page in this app is per-user and reads the session cookie, so we
  // keep the classic dynamic rendering model (no Cache Components).
  experimental: {
    serverActions: {
      // Progress photos are uploaded through a Server Action.
      bodySizeLimit: "6mb",
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
