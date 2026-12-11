import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  // GitHub Pages serves the site under /<repo>/; the deploy workflow passes it in.
  // The router takes its base path from this too.
  base: process.env.PAGES_BASE_PATH ? `${process.env.PAGES_BASE_PATH}/` : "/",
  resolve: { tsconfigPaths: true },
  plugins: [
    tailwindcss(),
    // Static mock: one prerendered HTML shell (index.html), every route runs in the browser.
    tanstackStart({
      spa: { enabled: true, prerender: { outputPath: "/index" } },
    }),
    viteReact(),
  ],
});
