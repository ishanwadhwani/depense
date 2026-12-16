import { Request, Response, NextFunction, CookieOptions } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma";

// No fallback: a guessable default would let anyone forge login tokens.
export const JWT_SECRET: string = (() => {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) {
    throw new Error(
      "JWT_SECRET is missing or shorter than 32 characters. Set it in backend/.env"
    );
  }
  return s;
})();

export const AUTH_COOKIE = "token";
const TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

/**
 * httpOnly: page JavaScript can't read it (an XSS bug can't steal it).
 * sameSite lax: not sent on cross-site POST/PATCH/DELETE (blocks CSRF).
 * secure: HTTPS-only in production. Vercel sets VERCEL=1 on its servers.
 */
const cookieOptions = (): CookieOptions => ({
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production" || process.env.VERCEL === "1",
  path: "/",
  maxAge: TOKEN_TTL_SECONDS * 1000,
});

type TokenPayload = { userId: string; tv: number };

/** Signs a token for the user and sets it as the auth cookie. */
export function issueAuthCookie(
  res: Response,
  user: { id: string; tokenVersion: number }
) {
  const token = jwt.sign(
    { userId: user.id, tv: user.tokenVersion } satisfies TokenPayload,
    JWT_SECRET,
    { algorithm: "HS256", expiresIn: TOKEN_TTL_SECONDS }
  );
  res.cookie(AUTH_COOKIE, token, cookieOptions());
}

export function clearAuthCookie(res: Response) {
  const { maxAge, ...opts } = cookieOptions();
  res.clearCookie(AUTH_COOKIE, opts);
}

function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i === -1) continue;
    if (part.slice(0, i).trim() === name) {
      try {
        return decodeURIComponent(part.slice(i + 1).trim());
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

export interface AuthRequest extends Request {
  user?: { userId: string };
}

export const authMiddleware = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  // Cookie first (browser). Bearer header still accepted for API tools/tests.
  const authHeader = req.headers.authorization;
  const token =
    readCookie(req, AUTH_COOKIE) ??
    (authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : undefined);

  if (!token) {
    return res.status(401).json({ error: "Please log in to continue" });
  }

  let payload: TokenPayload;
  try {
    payload = jwt.verify(token, JWT_SECRET, {
      algorithms: ["HS256"],
    }) as TokenPayload;
  } catch {
    clearAuthCookie(res);
    return res.status(401).json({ error: "Your session is not valid. Please log in again." });
  }

  // Tokens from before the last password change (or a deleted user) are dead.
  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: { tokenVersion: true },
  });
  if (!user || user.tokenVersion !== payload.tv) {
    clearAuthCookie(res);
    return res
      .status(401)
      .json({ error: "Session expired. Please log in again." });
  }

  req.user = { userId: payload.userId };
  next();
};
