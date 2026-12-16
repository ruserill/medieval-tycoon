import { defineConfig } from "vite";

export default defineConfig({
  build: {
    rollupOptions: {
      input: ["index.html", "tasks/index.html"],
      output: { manualChunks: { phaser: ["phaser"] } },
    },
  },
});
