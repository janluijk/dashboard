import type { NextConfig } from "next";
import { zoneRewrites } from "./src/lib/zones";

const nextConfig: NextConfig = {
  turbopack: { root: __dirname },
  outputFileTracingIncludes: {
    "/stafkaart/[id]/image": ["./assets/fonts/**/*"],
  },
  // Multi-zones: /todo etc. come from their own deployments (src/lib/zones.ts, docs/zones.md).
  async rewrites() {
    return zoneRewrites();
  },
};

export default nextConfig;
