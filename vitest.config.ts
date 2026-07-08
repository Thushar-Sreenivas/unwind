import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["app/main/**/*.test.ts", "app/renderer/**/*.test.ts"],
  },
});
