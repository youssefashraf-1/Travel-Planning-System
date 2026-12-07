export const actionLabels = {
  "book-flight": "Book flight",
  "book-hotel": "Book hotel",
  "review-stay": "Review stay",
  "write-post": "Write a post",
} as const;

export type AccountAction = keyof typeof actionLabels;

export function isAccountAction(action: string): action is AccountAction {
  return Object.hasOwn(actionLabels, action);
}

export function actionPath(action: AccountAction, id?: string) {
  return `/continue/${action}${id ? `?id=${encodeURIComponent(id)}` : ""}`;
}

export function safeReturnPath(value: unknown) {
  if (typeof value !== "string" || !value.startsWith("/continue/") || value.length > 140) return undefined;
  const url = new URL(value, "https://atlas.invalid");
  if (url.origin !== "https://atlas.invalid" || url.hash) return undefined;
  const action = url.pathname.slice("/continue/".length);
  if (!isAccountAction(action)) return undefined;
  const id = url.searchParams.get("id");
  if (action === "write-post") return id === null ? actionPath(action) : undefined;
  return id && /^[a-f\d]{24}$/i.test(id) ? actionPath(action, id) : undefined;
}

export function loginPath(returnTo?: string, expired = false) {
  const params = new URLSearchParams();
  if (returnTo) params.set("returnTo", returnTo);
  if (expired) params.set("reason", "expired");
  return params.size ? `/login?${params}` : "/login";
}
