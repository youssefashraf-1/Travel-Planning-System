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
  `/api/flight-bookings/${id}/seat`,
  `/api/flight-bookings/${id}/change-flight`,
  "/api/flights/search",
  `/api/flights/${id}/seats`,
  `/api/bookings/:type(flight|hotel)/${id}/policies`,
  `/api/bookings/:type(flight|hotel)/${id}/accept-policies`,
  "/api/payments",
  `/api/payments/${id}`,
  `/api/payments/${id}/retry`,
  `/api/refunds/${id}`,
  // Phase 19: hotel reservations and reviews.
  "/api/hotel-bookings",
  `/api/hotel-bookings/${id}`,
  `/api/hotel-bookings/${id}/cancel`,
  `/api/hotel-bookings/${id}/review`,
  `/api/reviews/${id}`,
  `/api/reviews/${id}/reply`,
  // Phase 20: itineraries, budgets and sharing.
  "/api/itineraries",
  `/api/itineraries/${id}`,
  `/api/itineraries/${id}/days`,
  `/api/itineraries/${id}/days/reorder`,
  `/api/itineraries/${id}/days/:dayId([a-fA-F0-9]{24})`,
  `/api/itineraries/${id}/days/:dayId([a-fA-F0-9]{24})/activities`,
  `/api/itineraries/${id}/days/:dayId([a-fA-F0-9]{24})/budgets`,
  `/api/itineraries/${id}/transport-costs`,
  `/api/itineraries/${id}/budget-summary`,
  `/api/itineraries/${id}/clone`,
  `/api/itineraries/${id}/pdf`,
  `/api/itineraries/${id}/bookings`,
  `/api/itineraries/${id}/bookings/:linkId([a-fA-F0-9]{24})`,
  `/api/activities/${id}`,
  `/api/activities/${id}/images`,
  `/api/activities/${id}/images/:imageId([a-fA-F0-9]{24})`,
  `/api/budgets/${id}`,
  `/api/transport-costs/${id}`,
  // Phase 21: blog, comments, likes and reports.
  "/api/posts",
  "/api/posts/mine",
  `/api/posts/mine/${id}`,
  `/api/posts/${id}`,
  `/api/posts/${id}/images`,
  `/api/posts/${id}/images/:imageId([a-fA-F0-9]{24})`,
  `/api/posts/${id}/like`,
  `/api/posts/${id}/itinerary`,
  `/api/posts/${id}/comments`,
  `/api/comments/${id}`,
  "/api/reports",
  // Phase 22: airline and hotel moderator dashboards.
  `/api/airlines/${id}`,
  `/api/airlines/${id}/baggage-policy`,
  `/api/airlines/${id}/cancellation-policy`,
  `/api/airlines/${id}/logo`,
  `/api/airlines/${id}/flights`,
  `/api/airlines/${id}/flights/:flightId([a-fA-F0-9]{24})`,
  "/api/flights",
  `/api/flights/${id}`,
  `/api/flights/${id}/cabins`,
  `/api/flights/${id}/cabins/:cabinId([a-fA-F0-9]{24})`,
  `/api/flights/${id}/cancel`,
  `/api/flights/${id}/bookings`,
  `/api/flights/${id}/passengers/export`,
  `/api/hotels/${id}`,
  `/api/hotels/${id}/policies`,
  `/api/hotels/${id}/rooms`,
  `/api/hotels/${id}/rooms/:roomId([a-fA-F0-9]{24})`,
  `/api/hotels/${id}/rooms/:roomId([a-fA-F0-9]{24})/availability`,
  `/api/hotels/${id}/availability`,
  `/api/hotels/${id}/reservations`,
  `/api/hotels/${id}/photos`,
  `/api/hotels/${id}/photos/:photoId([a-fA-F0-9]{24})`,
  // Phase 23: administration, moderation and audit (admin only on the backend).
  "/api/airlines",
  "/api/hotels",
  "/api/admin/moderators",
  "/api/admin/accounts",
  `/api/admin/accounts/${id}/:action(suspend|reactivate)`,
  `/api/admin/users/${id}/reset-password`,
  "/api/admin/providers/:type(airline|hotel)",
  `/api/admin/providers/:type(airline|hotel)/${id}/:action(deactivate|reactivate)`,
  "/api/admin/bookings",
  "/api/admin/audit-logs",
  "/api/admin/reports",
  `/api/admin/reports/${id}/resolve`,
  `/api/admin/content/:type(post|comment|review|itinerary)/${id}`,
  `/api/admin/content/:type(post|comment|review|itinerary)/${id}/hide`,
  // Phase 25: optional features.
  "/api/favourites",
  `/api/favourites/:type(hotel|itinerary)/${id}`,
  "/api/admin/analytics",
  "/api/notifications",
  "/api/notifications/unread-count",
  "/api/notifications/read-all",
  `/api/notifications/${id}/read`,
];

/** @type {import('next').NextConfig} */
const config = {
  async rewrites() {
    const origin = new URL(process.env.BACKEND_URL ?? "http://127.0.0.1:3000").origin;
    const auth = ["register", "login", "me", "refresh", "logout", "change-password", "verify-email", "resend-verification", "forgot-password", "reset-password"].map((action) => ({
      source: `/api/auth/${action}`,
      destination: `${origin}/api/auth/${action}`,
    }));
    // Public reads the browser makes directly (paged reviews) and uploaded photos.
    const publicRoutes = [`/api/hotels/${id}/reviews`, "/uploads/:path*"].map((source) => ({
      source,
      destination: `${origin}${source.replace(/\([^)]*\)/g, "")}`,
    }));
    return [...auth, ...publicRoutes, ...privateRoutes.map((source) => ({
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
