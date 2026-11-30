import { defineConfig } from "vite";

export default defineConfig({
  build: {
    // The Kotlin SDK is one ~1.3 MB chunk (about 290 KB gzipped). It loads
    // only when you connect, so it doesn't hold up the first page load.
    chunkSizeWarningLimit: 1500,
  },
});
