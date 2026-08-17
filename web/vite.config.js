import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Dev server only. Allows requests through the docker-compose service name and any
    // host-mapped port.
    allowedHosts: true,
  },
  preview: {
    // `vite preview` is what serves the production build in the Railway/Nixpacks deploy path
    // (see web/package.json's "start" script) — needs the same host allowance since the
    // request arrives with the platform's public domain as the Host header, not localhost.
    allowedHosts: true,
  },
});
