import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { nodePolyfills } from 'vite-plugin-node-polyfills';

export default defineConfig({
  plugins: [
    react(),
    nodePolyfills({
      globals: {
        Buffer: true,
        global: true,
        process: true,
      },
      protocolImports: true,
    }),
  ],
  server: {
    port: 3000,
  },
  build: {
    target: "esnext",
    minify: false,
  },
  optimizeDeps: {
    exclude: ['@aztec/bb.js'],
    esbuildOptions: {
      target: "esnext",
    },
  },
  resolve: {
    alias: {
      pino: 'pino/browser.js',
    },
  },
});
