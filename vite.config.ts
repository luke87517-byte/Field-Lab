import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// FieldLab always runs on port 3007 (3000-3002 are reserved by other local projects).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3007,
    strictPort: true,
  },
  preview: {
    port: 3007,
    strictPort: true,
  },
});
