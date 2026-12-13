import type { NextConfig } from "next";

// /api/* is passed to the Express backend by middleware.ts (BACKEND_URL).

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // keep production source maps off so the original source isn't shipped
  productionBrowserSourceMaps: false,

  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
