import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "0.0.0.0",       // écoute sur toutes les interfaces réseau
    port: 5173,
    strictPort: true,
  },
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks: {
          "vendor-react":  ["react", "react-dom"],
          "vendor-ethers": ["ethers"],
          "vendor-chart":  ["chart.js", "react-chartjs-2"],
        },
      },
    },
  },
});
