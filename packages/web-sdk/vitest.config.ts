import { defineProject } from "vitest/config";

export default defineProject({
  test: {
    name: "@meshtastic/web-sdk",
    environment: "happy-dom",
    globals: true,
    mockReset: true,
    clearMocks: true,
    restoreMocks: true,
    include: ["src/**/*.test.ts"],
  },
});
