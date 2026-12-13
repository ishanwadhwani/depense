import { describe, it, expect } from "vitest";
import { newAgent, signup, makeGroup } from "./helpers";

describe("data never leaks", () => {
  it("no response ever contains a password hash", async () => {
    const [a, b] = [await signup("A"), await signup("B")];
    const g = await makeGroup(a, [b]);
    const e = (await a.post("/expenses").send({ description: "Rent", amount: 100, groupId: g })).body;
    await b.post(`/groups/${g}/record-payment`).send({ fromId: b.user.id, toId: a.user.id, amount: 10 });

    const responses = await Promise.all([
      a.get("/auth/me"),
      a.get("/groups"),
      a.get(`/groups/${g}`),
      a.get(`/groups/${g}/expenses`),
      a.get(`/groups/${g}/settlements`),
      a.get("/expenses"),
      a.get(`/expenses/${e.id}`),
      a.get(`/users?email=${encodeURIComponent(b.user.email)}`),
      a.post("/groups").send({ name: "Other", members: [b.user.id] }),
    ]);
    for (const r of responses) {
      expect(r.status).toBeLessThan(300);
      expect(JSON.stringify(r.body)).not.toMatch(/"password"|\$2[aby]\$/);
    }
  });

  it("errors do not expose stack traces", async () => {
    const res = await newAgent()
      .post("/auth/login")
      .set("Content-Type", "application/json")
      .send('{"broken json');
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).not.toMatch(/node_modules|at .*\(/);
  });

  it("hides the X-Powered-By header", async () => {
    const res = await newAgent().get("/");
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });
});

describe("cross-site requests", () => {
  it("rejects changes coming from another website", async () => {
    const a = await signup("A");
    const res = await a
      .post("/personal-expenses")
      .set("Origin", "https://evil.example")
      .send({ description: "x", amount: 1 });
    expect(res.status).toBe(403);
  });

  it("allows the real frontend origin", async () => {
    const a = await signup("A");
    const res = await a
      .post("/personal-expenses")
      .set("Origin", "http://localhost:3000")
      .send({ description: "Tea", amount: 1 });
    expect(res.status).toBe(201);
  });
});
