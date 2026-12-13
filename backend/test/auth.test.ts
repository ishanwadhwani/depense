import { describe, it, expect } from "vitest";
import jwt from "jsonwebtoken";
import { newAgent, signup } from "./helpers";

describe("signup and login", () => {
  it("signup sets a secure httpOnly cookie and never returns the token", async () => {
    const agent = newAgent();
    const res = await agent
      .post("/auth/signup")
      .send({ name: "Asha", email: "Asha@Example.test", password: "Password123!" });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeUndefined();
    expect(res.body.user.email).toBe("asha@example.test");
    const cookie = res.headers["set-cookie"]?.[0] ?? "";
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);

    const me = await agent.get("/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.user.name).toBe("Asha");
  });

  it("rejects weak passwords, bad emails and duplicates", async () => {
    const a = newAgent();
    expect((await a.post("/auth/signup").send({ name: "A", email: "a@example.test", password: "short" })).status).toBe(400);
    expect((await a.post("/auth/signup").send({ name: "A", email: "not-an-email", password: "Password123!" })).status).toBe(400);
    await signup("Dup");
    const dupEmail = (await newAgent().post("/auth/signup").send({ name: "B", email: "b1@example.test", password: "Password123!" }));
    expect(dupEmail.status).toBe(201);
    expect((await newAgent().post("/auth/signup").send({ name: "B", email: "B1@example.test", password: "Password123!" })).status).toBe(400);
  });

  it("logs in with the right password only", async () => {
    const u = await signup("Login");
    const bad = await newAgent().post("/auth/login").send({ email: u.user.email, password: "wrong-password" });
    expect(bad.status).toBe(400);
    const good = await newAgent().post("/auth/login").send({ email: u.user.email.toUpperCase(), password: "Password123!" });
    expect(good.status).toBe(200);
    expect(good.body.token).toBeUndefined();
  });

  it("logout ends the session", async () => {
    const u = await signup("Out");
    expect((await u.post("/auth/logout")).status).toBe(200);
    expect((await u.get("/auth/me")).status).toBe(401);
  });

  it("rate-limits repeated failed logins", async () => {
    const u = await signup("Brute");
    const attacker = newAgent();
    const codes: number[] = [];
    for (let i = 0; i < 12; i++) {
      codes.push((await attacker.post("/auth/login").send({ email: u.user.email, password: "guess" + i })).status);
    }
    expect(codes).toContain(429);
  });
});

describe("sessions", () => {
  it("changing the password logs out every other device", async () => {
    const u = await signup("Pwd");
    const otherDevice = newAgent();
    await otherDevice.post("/auth/login").send({ email: u.user.email, password: "Password123!" });
    expect((await otherDevice.get("/auth/me")).status).toBe(200);

    const change = await u
      .patch("/auth/password")
      .send({ currentPassword: "Password123!", newPassword: "NewPassword456!" });
    expect(change.status).toBe(200);

    expect((await u.get("/auth/me")).status).toBe(200); // this device stays in
    expect((await otherDevice.get("/auth/me")).status).toBe(401);
  });

  it("rejects forged and unsigned tokens", async () => {
    const u = await signup("Forge");
    const forged = jwt.sign({ userId: u.user.id, tv: 0 }, "supersecret");
    expect((await newAgent().get("/auth/me").set("Authorization", `Bearer ${forged}`)).status).toBe(401);
    const none = jwt.sign({ userId: u.user.id, tv: 0 }, "", { algorithm: "none" });
    expect((await newAgent().get("/auth/me").set("Authorization", `Bearer ${none}`)).status).toBe(401);
  });

  it("protected routes need a login", async () => {
    const anon = newAgent();
    for (const path of ["/auth/me", "/groups", "/expenses", "/profile/stats", "/personal-expenses"]) {
      expect((await anon.get(path)).status).toBe(401);
    }
  });
});
