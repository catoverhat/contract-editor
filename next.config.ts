import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static mock for GitHub Pages: no server, data lives in the browser.
  output: "export",
  // GitHub Pages serves the site under /<repo>; the deploy workflow passes it in.
  basePath: process.env.PAGES_BASE_PATH,
  trailingSlash: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
