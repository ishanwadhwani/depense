import { randomBytes } from "crypto";

/** How long an invite link works after it is made. */
export const INVITE_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

/** 18 random bytes: 24 URL-safe characters, far too many to guess. */
export const newInviteToken = () => randomBytes(18).toString("base64url");

export const inviteExpiry = (from = new Date()) => new Date(from.getTime() + INVITE_DAYS * DAY_MS);

/** Cheap shape check before touching the database. */
export const looksLikeToken = (t: unknown): t is string =>
  typeof t === "string" && /^[A-Za-z0-9_-]{16,64}$/.test(t);

export const isExpired = (invite: { expiresAt: Date }, now = new Date()) => invite.expiresAt <= now;

/** What the API sends back about a group's link. */
export const inviteView = (invite: { token: string; expiresAt: Date; createdAt: Date }) => ({
  token: invite.token,
  expiresAt: invite.expiresAt,
  createdAt: invite.createdAt,
});

export const INVITE_NOT_FOUND =
  "It may have been turned off or replaced with a new one. Ask someone in the group for a new link.";
export const INVITE_EXPIRED = "This invite link has expired. Ask someone in the group for a new one.";
