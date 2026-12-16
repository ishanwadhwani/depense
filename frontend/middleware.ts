import { NextResponse, type NextRequest } from "next/server";

/**
 * The browser only ever talks to this site. Every /api/* request is passed on
 * to the Express backend (BACKEND_URL), which keeps the login cookie
 * first-party: it works with SameSite=Lax and needs no CORS.
 *
 * In production two headers are added on the way. PROXY_SECRET proves to the
 * backend that the request came through here, and the visitor's IP lets the
 * backend's per-IP limits count each person separately instead of treating
 * everyone as one proxy address.
 */
export const PROXY_KEY_HEADER = "x-depense-proxy-key";
export const CLIENT_IP_HEADER = "x-depense-client-ip";

export function middleware(req: NextRequest) {
  const backend = process.env.BACKEND_URL || "http://localhost:4000";
  const path = req.nextUrl.pathname.replace(/^\/api/, "") || "/";
  const target = new URL(path + req.nextUrl.search, backend);

  const headers = new Headers(req.headers);
  // Never pass on values a visitor tried to set themselves.
  headers.delete(PROXY_KEY_HEADER);
  headers.delete(CLIENT_IP_HEADER);

  const secret = process.env.PROXY_SECRET;
  if (secret) {
    headers.set(PROXY_KEY_HEADER, secret);
    // On Vercel, x-forwarded-for is set by the platform: the first entry is the visitor.
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip")?.trim();
    if (ip) headers.set(CLIENT_IP_HEADER, ip);
  }

  return NextResponse.rewrite(target, { request: { headers } });
}

export const config = { matcher: ["/api", "/api/:path*"] };
