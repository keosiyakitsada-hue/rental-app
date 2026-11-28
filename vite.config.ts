import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: process.env.VITE_BASE_PATH || "/",
  build: {
    sourcemap: false,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "react-vendor",
              test: /node_modules\/(react|react-dom|scheduler|react-router|react-router-dom)\//,
              priority: 30,
            },
            {
              name: "supabase-vendor",
              test: /node_modules\/@supabase\//,
              priority: 20,
            },
            {
              name: "forms-vendor",
              test: /node_modules\/(zod|react-hook-form|@hookform)\//,
              priority: 20,
            },
          ],
        },
      },
    },
  },
});
