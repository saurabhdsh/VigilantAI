import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

/** Paths forwarded to the Vigilant API during `npm run dev` */
const API_PATHS = [
  "/auth",
  "/dashboard",
  "/providers",
  "/analytics",
  "/coding-intelligence",
  "/coding-intensity",
  "/recommendations",
  "/hitl",
  "/agents",
  "/ingestion",
  "/audit",
  "/copilot",
  "/health",
  "/ready",
  "/docs",
];

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  // Server-side only — not exposed to the browser bundle
  const apiOrigin = env.VIGILANT_API_ORIGIN || "http://127.0.0.1:8000";

  const proxy = Object.fromEntries(
    API_PATHS.map((path) => [
      path,
      {
        target: apiOrigin,
        changeOrigin: true,
        configure(proxy) {
          proxy.on("proxyReq", (proxyReq, req) => {
            const auth = req.headers.authorization;
            if (auth) proxyReq.setHeader("Authorization", auth);
          });
        },
      },
    ])
  );

  return {
    plugins: [react()],
    server: {
      port: 5173,
      proxy,
    },
  };
});
