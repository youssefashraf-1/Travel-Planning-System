export const roleRoutes = {
  traveler: { path: "traveler", title: "Traveler home" },
  airline_moderator: { path: "airline", title: "Airline moderator home" },
  hotel_moderator: { path: "hotel", title: "Hotel moderator home" },
  admin: { path: "admin", title: "Administrator home" },
};

export interface Account {
  id: string;
  name: string;
  email: string;
  role: keyof typeof roleRoutes;
  mustChangePassword: boolean;
  emailVerified?: boolean;
}

export function accountPath(role: Account["role"]) {
  return `/account/${roleRoutes[role].path}`;
}

export function authRequest(action: string, method = "GET", body?: object) {
  return request(`/api/auth/${action}`, method, body);
}

function request(path: string, method: string, body?: object) {
  return fetch(path, {
    method, credentials: "same-origin", cache: "no-store",
    ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
  });
}

let renewal: Promise<Response> | undefined;

export async function withRenewal(send: () => Promise<Response>) {
  let response = await send();
  if (response.status === 401) {
    // Share an in-flight refresh because refresh tokens rotate after one use.
    renewal ??= authRequest("refresh", "POST").finally(() => { renewal = undefined; });
    const renewed = await renewal;
    response = renewed.ok ? await send() : renewed;
  }
  return response;
}

/** A same-origin NestJS request that renews an expired session once. */
export function apiRequest(path: string, method = "GET", body?: object) {
  return withRenewal(() => request(path, method, body));
}

export function currentAccount() {
  return withRenewal(() => authRequest("me"));
}

export function profileRequest(method = "GET", body?: object) {
  return withRenewal(() => request("/api/users/me", method, body));
}

export function changePassword(currentPassword: string, newPassword: string) {
  return withRenewal(() => authRequest("change-password", "PATCH", { currentPassword, newPassword }));
}

export function validPassword(password: string) {
  return password.length >= 8 && password.length <= 128 && /[A-Za-z]/.test(password) && /\d/.test(password);
}

export async function errorMessages(response: Response): Promise<string[]> {
  const body: { message?: string | string[] } = await response.json().catch(() => ({}));
  return Array.isArray(body.message) ? body.message : body.message ? [body.message] : [];
}
