import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.1.183"],
  devIndicators: false,
  async rewrites() {
    return [{ source: "/pawshift", destination: "/pawshift/index.html" }];
  },
  async redirects() {
    return [{ source: "/version/2", destination: "/", permanent: true }];
  },
  async headers() {
    return [
      {
        source: "/pawshift",
        headers: [{ key: "Link", value: '</pawshift/install.md>; rel="help"; type="text/markdown", </pawshift/release.json>; rel="describedby"; type="application/json"' }],
      },
      {
        source: "/pawshift/install.md",
        headers: [{ key: "Content-Type", value: "text/markdown; charset=utf-8" }],
      },
      {
        source: "/dotmorph-assets/codecs/:path*.depth",
        headers: [
          { key: "Content-Type", value: "application/octet-stream" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      {
        source: "/dotmorph-assets/frames/:path*.webp",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/font/:file*.woff2",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
