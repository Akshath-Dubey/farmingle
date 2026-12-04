import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PGlite (the local-dev database) loads its WASM files from disk, so it must not be bundled.
  serverExternalPackages: ["@electric-sql/pglite"],
};

export default nextConfig;
