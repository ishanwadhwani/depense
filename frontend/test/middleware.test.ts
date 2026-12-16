// @vitest-environment node
import { describe, it, expect, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { middleware, PROXY_KEY_HEADER, CLIENT_IP_HEADER } from "@/middleware";

const forwarded = (res: Response, name: string) => res.headers.get(`x-middleware-request-${name}`);

describe("api proxy middleware", () => {
  afterEach(() => {
    delete process.env.BACKEND_URL;
    delete process.env.PROXY_SECRET;
  });

  it("passes /api/* to the backend with the path and query kept", () => {
    process.env.BACKEND_URL = "https://api.example.test";
    const res = middleware(new NextRequest("https://depense.example.test/api/groups/abc?x=1"));
    expect(res.headers.get("x-middleware-rewrite")).toBe("https://api.example.test/groups/abc?x=1");
  });

  it("adds the shared key and the visitor IP when a secret is set", () => {
    process.env.PROXY_SECRET = "s3cret";
    const res = middleware(
      new NextRequest("https://depense.example.test/api/auth/me", {
        headers: { "x-forwarded-for": "203.0.113.7, 10.0.0.1" },
      })
    );
    expect(forwarded(res, PROXY_KEY_HEADER)).toBe("s3cret");
    expect(forwarded(res, CLIENT_IP_HEADER)).toBe("203.0.113.7");
  });

  it("drops proxy headers a visitor tries to send", () => {
    const res = middleware(
      new NextRequest("https://depense.example.test/api/auth/me", {
        headers: { [PROXY_KEY_HEADER]: "guess", [CLIENT_IP_HEADER]: "1.2.3.4" },
      })
    );
    expect(forwarded(res, PROXY_KEY_HEADER)).toBeNull();
    expect(forwarded(res, CLIENT_IP_HEADER)).toBeNull();
  });
});
