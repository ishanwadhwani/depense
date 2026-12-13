import { Request, Response, NextFunction } from "express";
import { timingSafeEqual } from "crypto";
import type { DB } from "./prisma";

/**
 * The only user fields that may ever be sent to a client.
 * Never use `user: true` / `paidBy: true` in a response query:
 * that returns the bcrypt password hash too.
 */
export const publicUserSelect = { id: true, name: true, email: true } as const;

/** Max length of free-text fields (descriptions, names). */
export const MAX_TEXT = 200;

export const isNonEmptyText = (v: unknown, max = MAX_TEXT): v is string =>
  typeof v === "string" && v.trim().length > 0 && v.length <= max;

export async function isGroupMember(
  prisma: DB,
  groupId: string,
  userId: string
): Promise<boolean> {
  const m = await prisma.groupMember.findFirst({
    where: { groupId, userId },
    select: { id: true },
  });
  return !!m;
}

/* ---------------- Daily limit on group transactions ---------------- */

/** Group expenses + recorded payments one user may enter per day. */
export const DAILY_GROUP_TX_LIMIT = 7;

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** Midnight today in India (IST), as a UTC Date. */
export function startOfTodayIST(now = new Date()): Date {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  ist.setUTCHours(0, 0, 0, 0);
  return new Date(ist.getTime() - IST_OFFSET_MS);
}

export async function dailyGroupTxCount(prisma: DB, userId: string) {
  return prisma.expense.count({
    where: {
      createdById: userId,
      groupId: { not: null },
      createdAt: { gte: startOfTodayIST() },
    },
  });
}

export const dailyLimitMessage = `Daily limit reached: you can add up to ${DAILY_GROUP_TX_LIMIT} group expenses/payments per day. Try again tomorrow.`;

/* ---------------- CSRF protection ---------------- */

/**
 * Auth uses a cookie, so a malicious site could try to make the browser send
 * requests that change data (CSRF). Browsers always send an Origin header on
 * cross-site POST/PATCH/DELETE: reject any that isn't one of ours.
 * (SameSite=Lax on the cookie already blocks most of this; this is a 2nd layer.)
 */
export function originCheck(allowedOrigins: string[]) {
  const safe = new Set(["GET", "HEAD", "OPTIONS"]);
  return (req: Request, res: Response, next: NextFunction) => {
    if (safe.has(req.method)) return next();
    const origin = req.headers.origin;
    if (origin && !allowedOrigins.includes(origin)) {
      return res.status(403).json({ error: "Forbidden origin" });
    }
    next();
  };
}

/* ---------------- Requests from the frontend proxy ---------------- */

/**
 * In production the browser never calls this API directly: the frontend
 * proxies /api/* here and adds two headers. One carries a secret shared by
 * both apps (PROXY_SECRET), the other the visitor's real IP. Without them
 * every visitor would look like the proxy, and the per-IP limits below would
 * lock everyone out together.
 */
export const PROXY_KEY_HEADER = "x-depense-proxy-key";
export const CLIENT_IP_HEADER = "x-depense-client-ip";

function fromTrustedProxy(req: Request): boolean {
  const secret = process.env.PROXY_SECRET;
  const sent = req.get(PROXY_KEY_HEADER);
  if (!secret || !sent) return false;
  const a = Buffer.from(sent);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** The visitor's IP: from the proxy header when the request is ours, else req.ip. */
export function clientIp(req: Request): string {
  if (fromTrustedProxy(req)) {
    const ip = req.get(CLIENT_IP_HEADER)?.trim();
    if (ip) return ip;
  }
  return req.ip ?? "unknown";
}

/**
 * When PROXY_SECRET is set, only the frontend proxy may call the API, so
 * nobody can go around it (and its IP header) by calling this host directly.
 * GET / stays open as a simple health check.
 */
export function requireProxy() {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!process.env.PROXY_SECRET) return next();
    if (req.method === "GET" && req.path === "/") return next();
    if (fromTrustedProxy(req)) return next();
    return res.status(403).json({ error: "Forbidden" });
  };
}

/**
 * Minimal in-memory rate limiter (per IP, fixed window).
 * Each server instance keeps its own counts, so on a host that runs several
 * copies at once (like Vercel) the real limit is a little looser. Move the
 * counts to a shared store (database or Redis) if that ever matters.
 */
export function rateLimit({
  windowMs,
  max,
  key = clientIp,
}: {
  windowMs: number;
  max: number;
  /** what to count by (default: client IP); return null to skip */
  key?: (req: Request) => string | null;
}) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const k = key(req);
    if (k === null) return next();
    let entry = hits.get(k);

    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(k, entry);
    }
    entry.count++;

    if (hits.size > 10_000) {
      for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
    }

    if (entry.count > max) {
      res.setHeader("Retry-After", Math.ceil((entry.resetAt - now) / 1000));
      return res
        .status(429)
        .json({ error: "Too many attempts. Please try again later." });
    }
    next();
  };
}
