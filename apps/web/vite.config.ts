import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";
import { defineConfig } from "vitest/config";

// Baut die App als eine einzige HTML-Datei (CSS und JS eingebettet),
// damit sie als Claude-Artefakt veröffentlicht werden kann.
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  build: { target: "es2022" },
  test: { include: ["test/**/*.test.ts"] },
});
