import { describe, it, expect, afterEach } from "vitest";
import request from "supertest";
import app from "../src/app";
import { CLIENT_IP_HEADER, PROXY_KEY_HEADER } from "../src/lib/security";

const SECRET = "test-proxy-secret-0123456789abcdef";

describe("frontend proxy guard", () => {
  afterEach(() => {
    delete process.env.PROXY_SECRET;
  });

  it("lets every request through when no secret is set (local dev)", async () => {
    const res = await request(app).get("/auth/me");
    expect(res.status).toBe(401);
  });

  it("blocks direct calls when a secret is set, but keeps the health check open", async () => {
    process.env.PROXY_SECRET = SECRET;
    expect((await request(app).get("/auth/me")).status).toBe(403);
    expect((await request(app).get("/auth/me").set(PROXY_KEY_HEADER, "wrong")).status).toBe(403);
    expect((await request(app).get("/")).status).toBe(200);
  });

  it("accepts calls that carry the secret", async () => {
    process.env.PROXY_SECRET = SECRET;
    const res = await request(app).get("/auth/me").set(PROXY_KEY_HEADER, SECRET);
    expect(res.status).toBe(401);
  });

  it("rate-limits by the visitor IP the proxy sends, not by the proxy address", async () => {
    process.env.PROXY_SECRET = SECRET;
    const login = (ip: string, i: number) =>
      request(app)
        .post("/auth/login")
        .set(PROXY_KEY_HEADER, SECRET)
        .set(CLIENT_IP_HEADER, ip)
        .send({ email: `nobody${i}@example.test`, password: "guess" });

    const first: number[] = [];
    for (let i = 0; i < 11; i++) first.push((await login("203.0.113.7", i)).status);
    expect(first.at(-1)).toBe(429);

    // A different visitor behind the same proxy is not affected.
    expect((await login("203.0.113.8", 99)).status).toBe(400);
  });

  it("ignores the IP header when the secret is missing", async () => {
    process.env.PROXY_SECRET = SECRET;
    const res = await request(app)
      .post("/auth/login")
      .set(CLIENT_IP_HEADER, "203.0.113.9")
      .send({ email: "x@example.test", password: "guess" });
    expect(res.status).toBe(403);
  });
});
