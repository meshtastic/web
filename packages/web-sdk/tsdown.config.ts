import { defineConfig } from "tsdown";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    "testing/index": "src/testing/index.ts",
  },
  format: "esm",
  platform: "browser",
  dts: true,
  unbundle: true,
});
