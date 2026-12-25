import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  outputFileTracingIncludes: { "/posts/\\[slug\\]": ["./src/preview/articles/*.md"] },
  turbopack: { root: process.cwd() },
};
export default config;
