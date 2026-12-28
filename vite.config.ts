import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";


const strapiTarget = process.env.VITE_STRAPI_URL || "http://localhost:1337";

const strapiProxy = {
  target: strapiTarget,
  changeOrigin: true,
  ws: true,
};

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
    proxy: {
      "/api": strapiProxy,
      "/uploads": strapiProxy,
      "/admin": strapiProxy,
      "/content-manager": strapiProxy,
      "/content-type-builder": strapiProxy,
      "/users-permissions": strapiProxy,
      "/upload": strapiProxy,
      "/i18n": strapiProxy,
      "/email": strapiProxy,
    },
  },
  plugins: [react()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
