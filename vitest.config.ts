import os from "node:os";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const safeMaxWorkers = Math.max(1, Math.min(3, Math.floor(os.cpus().length / 2)));

export default defineConfig({
  plugins: [react()],
  resolve: {
    conditions: ["import", "module", "browser", "default"],
  },
  test: {
    pool: "threads",
    maxWorkers: safeMaxWorkers,
    css: false,
    server: {
      deps: {
        inline: [/^three(?:\/|$)/, /^@react-three\//, /^three-stdlib(?:\/|$)/],
      },
    },
    exclude: ["**/node_modules/**", "**/dist/**", "tests/e2e/**"],
  },
});
