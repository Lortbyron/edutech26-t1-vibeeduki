import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // contract/ and demo-runs/ are read with fs at runtime: include them in the serverless bundle
  outputFileTracingIncludes: {
    "/api/**/*": ["./contract/v0.6/**/*", "./demo-runs/**/*"],
  },
  partialPrefetching: true,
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
