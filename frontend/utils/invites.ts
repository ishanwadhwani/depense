import { SITE } from "./site";

/** The full link people open to join, built from the site they are on. */
export function inviteUrl(token: string, origin: string) {
  return `${origin.replace(/\/+$/, "")}/join/${encodeURIComponent(token)}`;
}

/** The message that goes with the link when it is shared. */
export function inviteMessage(groupName: string, url: string) {
  return `Join "${groupName}" on ${SITE.name} so we can split costs and see who owes what: ${url}`;
}

/** Opens WhatsApp (app or web) with the message already written. */
export function whatsappHref(groupName: string, url: string) {
  return `https://wa.me/?text=${encodeURIComponent(inviteMessage(groupName, url))}`;
}

/** "Works until 22 December" style label. */
export function inviteExpiryLabel(expiresAt: string | Date, now = new Date()) {
  const date = new Date(expiresAt);
  if (isNaN(date.getTime())) return "";
  const opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long" };
  if (date.getFullYear() !== now.getFullYear()) opts.year = "numeric";
  return `Works until ${date.toLocaleDateString("en-IN", opts)}`;
}

/** Path to the invite page, used as ?next= when someone needs to log in first. */
export const joinPath = (token: string) => `/join/${encodeURIComponent(token)}`;

/** True when a ?next= value points back at an invite. */
export const isJoinPath = (path: string) => path.startsWith("/join/");
