import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: { root: __dirname },
  outputFileTracingIncludes: {
    "/stafkaart/[id]/image": ["./assets/fonts/**/*"],
  },
};

export default nextConfig;
