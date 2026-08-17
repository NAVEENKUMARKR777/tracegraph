import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Dev server only (production serves a static build via nginx — see Dockerfile.prod).
    // Allows requests through the docker-compose service name and any host-mapped port.
    allowedHosts: true,
  },
});
