import type { NextConfig } from "next";

const config: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  serverExternalPackages: ["pdfjs-dist", "pg"],
  logging: { serverFunctions: false },
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
};

export default config;
