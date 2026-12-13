/** Site-wide facts used in copy. Change them here, not in components. */
export const SITE = {
  name: "Depense",
  domain: "depense.app",
  tagline: "Split shared costs and always know who owes what.",
  contactEmail: "workforishanwadhwani@gmail.com",
  github: "https://github.com/ishanwadhwani",
  x: "https://x.com/Ishan75475294",
  /** Must match DAILY_GROUP_TX_LIMIT in backend/src/lib/security.ts */
  dailyGroupLimit: 7,
  /** Must match MAX_GROUP_MEMBERS in backend/src/lib/groups.ts */
  maxGroupMembers: 50,
  legalUpdated: "13 December 2026",
} as const;
