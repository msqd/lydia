import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The build `check.mjs` counts Tailwind compiles in.
export default defineConfig({
  plugins: [react(), tailwindcss({ optimize: false })],
  resolve: { dedupe: ["react", "react-dom"] },
  build: { outDir: "dist-unminified", minify: false, cssMinify: false },
});
