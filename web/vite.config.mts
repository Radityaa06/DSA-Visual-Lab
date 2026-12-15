import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, "web", "VITE_");
  const apiTarget = env.VITE_API_PROXY_TARGET || "http://127.0.0.1:8787";

  return {
    root: "web",
    base: mode === "production" ? "/react/" : "/",
    plugins: [react()],
    server: {
      host: "127.0.0.1",
      port: 5173,
      proxy: {
        "/api": apiTarget,
        "/v1": apiTarget,
        "/admin.html": apiTarget,
        "/css": apiTarget,
        "/js": apiTarget,
        "/assets": apiTarget,
      },
    },
    build: {
      outDir: "../frontend/react",
      emptyOutDir: true,
    },
  };
});
