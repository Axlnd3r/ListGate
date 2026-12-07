import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@tenmon/core", "@tenmon/data"],
  // The web app reads mainnet (read-only) and writes devnet only. No secrets reach the client.
  poweredByHeader: false,
};

export default config;
