import os from "node:os";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const safeMaxWorkers = Math.max(1, Math.min(3, Math.floor(os.cpus().length / 2)));

export default defineConfig({
  plugins: [react()],
  test: {
    pool: "vmThreads",
    maxWorkers: safeMaxWorkers,
    css: false,
    exclude: ["**/node_modules/**", "**/dist/**", "tests/e2e/**"],
  },
});
