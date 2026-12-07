import { fileURLToPath } from "node:url";

/** @type {import('next').NextConfig} */
const config = {
  async rewrites() {
    const origin = new URL(process.env.BACKEND_URL ?? "http://127.0.0.1:3000").origin;
    const auth = ["register", "login", "me", "refresh", "logout", "change-password"].map((action) => ({
      source: `/api/auth/${action}`,
      destination: `${origin}/api/auth/${action}`,
    }));
    return [
      ...auth,
      ...["/api/users/me", "/api/flight-bookings", "/api/flight-bookings/hold", "/api/flight-bookings/:id([a-fA-F0-9]{24})"].map((source) => ({ source, destination: `${origin}${source}` })),
    ];
  },
  async headers() {
    return ["/api/auth/:action", "/api/users/me", "/api/flight-bookings", "/api/flight-bookings/hold", "/api/flight-bookings/:id([a-fA-F0-9]{24})"].map((source) => ({
      source, headers: [{ key: "Cache-Control", value: "no-store" }],
    }));
  },
  turbopack: { root: fileURLToPath(new URL(".", import.meta.url)) },
};

export default config;
