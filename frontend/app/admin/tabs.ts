export const adminTabs = [
  ["accounts", "Accounts"],
  ["providers", "Airlines and hotels"],
  ["bookings", "Bookings"],
  ["reports", "Reports and content"],
  ["audit", "Audit log"],
  ["analytics", "Analytics"],
] as const;

export type AdminTab = (typeof adminTabs)[number][0];
