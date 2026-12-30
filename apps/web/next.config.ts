import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["pdfjs-dist"],
  logging: { serverFunctions: false },
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
};

export default config;
