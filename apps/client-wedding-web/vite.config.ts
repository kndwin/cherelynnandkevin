import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv, type Plugin } from "vite";
import { createWeddingCalendar } from "./src/module/wedding/wedding-calendar";
import { TIMELINE } from "./src/module/wedding/wedding-timeline";

const weddingCalendar = (): Plugin => {
  const fileName = "kevin-and-cherelynn-wedding.ics";
  const source = createWeddingCalendar(TIMELINE);
  return {
    name: "wedding-calendar",
    generateBundle() {
      this.emitFile({ type: "asset", fileName, source });
    },
    configureServer(server) {
      server.middlewares.use(`/${fileName}`, (_request, response) => {
        response.setHeader("Content-Type", "text/calendar; charset=utf-8");
        response.setHeader("Content-Disposition", "inline");
        response.end(source);
      });
    },
  };
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, "../..", "");
  const apiTarget = env.VITE_API_PROXY_TARGET ?? "https://api.cherelynnandkevin.localhost";
  const port = process.env.PORT ? Number(process.env.PORT) : undefined;

  return {
    envDir: "../..",
    plugins: [react(), tailwindcss(), weddingCalendar()],
    resolve: {
      alias: [
        { find: "@", replacement: new URL("./src", import.meta.url).pathname },
        { find: /^motion$/, replacement: new URL("./src/lib/motion.ts", import.meta.url).pathname },
      ],
    },
    server: {
      allowedHosts: ["wedding.cherelynnandkevin.localhost"],
      host: "0.0.0.0",
      port,
      proxy: {
        "/api": {
          target: apiTarget,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api/, ""),
          secure: false,
        },
      },
    },
  };
});
