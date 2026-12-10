/** Tells the header badge to refresh after notifications are read. */
export const UNREAD_EVENT = "atlas:unread-changed";

export function announceUnread(count: number) {
  window.dispatchEvent(new CustomEvent(UNREAD_EVENT, { detail: count }));
}
