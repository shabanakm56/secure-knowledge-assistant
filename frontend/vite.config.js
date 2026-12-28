import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// While developing, anything sent to /api goes to the FastAPI server.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8000",
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
});
