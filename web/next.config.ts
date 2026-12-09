import type { NextConfig } from "next";

// The browser talks to the API through this app's /api proxy: same origin, no CORS.
// Next.js evaluates rewrites at build time, so Docker passes API_INTERNAL_URL=http://api:8080
// as a build argument (SPEC.md > Docker requirements).
const apiInternalUrl = process.env.API_INTERNAL_URL ?? "http://localhost:8080";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
];

const nextConfig: NextConfig = {
  output: "standalone",
  turbopack: {
    // Keep Turbopack rooted at web/ even if a parent directory has a lockfile.
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
      },
    },
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${apiInternalUrl}/api/:path*`,
      },
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
