import { fileURLToPath } from "node:url";

const id = ":id([a-fA-F0-9]{24})";

/**
 * Private NestJS routes the browser calls through this origin, so the
 * HttpOnly session cookies stay same-origin. Each is listed on purpose.
 */
const privateRoutes = [
  "/api/users/me",
  "/api/flight-bookings",
  "/api/flight-bookings/hold",
  `/api/flight-bookings/${id}`,
  // Phase 18: checkout, payments, e-tickets, cancellation and notifications.
  `/api/flight-bookings/${id}/cancel`,
  `/api/flight-bookings/${id}/e-ticket`,
  `/api/bookings/:type(flight|hotel)/${id}/policies`,
  `/api/bookings/:type(flight|hotel)/${id}/accept-policies`,
  "/api/payments",
  `/api/payments/${id}`,
  `/api/payments/${id}/retry`,
  `/api/refunds/${id}`,
  "/api/notifications",
  "/api/notifications/unread-count",
  "/api/notifications/read-all",
  `/api/notifications/${id}/read`,
];

/** @type {import('next').NextConfig} */
const config = {
  async rewrites() {
    const origin = new URL(process.env.BACKEND_URL ?? "http://127.0.0.1:3000").origin;
    const auth = ["register", "login", "me", "refresh", "logout", "change-password"].map((action) => ({
      source: `/api/auth/${action}`,
      destination: `${origin}/api/auth/${action}`,
    }));
    return [...auth, ...privateRoutes.map((source) => ({
      source,
      // Parameter patterns belong to the source only.
      destination: `${origin}${source.replace(/\([^)]*\)/g, "")}`,
    }))];
  },
  async headers() {
    return ["/api/auth/:action", ...privateRoutes].map((source) => ({
      source, headers: [{ key: "Cache-Control", value: "no-store" }],
    }));
  },
  turbopack: { root: fileURLToPath(new URL(".", import.meta.url)) },
};

export default config;
