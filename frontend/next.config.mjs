import { fileURLToPath } from "node:url";

/** @type {import('next').NextConfig} */
const config = {
  async rewrites() {
    const origin = new URL(process.env.BACKEND_URL ?? "http://127.0.0.1:3000").origin;
    const auth = ["register", "login", "me", "refresh", "logout", "change-password"].map((action) => ({
      source: `/api/auth/${action}`,
      destination: `${origin}/api/auth/${action}`,
    }));
    return [...auth, { source: "/api/users/me", destination: `${origin}/api/users/me` }];
  },
  async headers() {
    return ["/api/auth/:action", "/api/users/me"].map((source) => ({
      source, headers: [{ key: "Cache-Control", value: "no-store" }],
    }));
  },
  turbopack: { root: fileURLToPath(new URL(".", import.meta.url)) },
};

export default config;
