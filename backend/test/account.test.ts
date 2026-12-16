import { describe, it, expect } from "vitest";
import { newAgent, signup, makeGroup } from "./helpers";

describe("deleting an account", () => {
  it("needs the right password", async () => {
    const a = await signup("A");
    expect((await a.delete("/auth/account").send({})).status).toBe(400);
    expect((await a.delete("/auth/account").send({ password: "wrong-password" })).status).toBe(403);
  });

  it("is blocked while any group balance is open", async () => {
    const [a, b] = [await signup("A"), await signup("B")];
    const g = await makeGroup(a, [b], "Flat");
    await a.post("/expenses").send({ description: "Wifi", amount: 60, groupId: g });

    const res = await b.delete("/auth/account").send({ password: "Password123!" });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/Flat/);
  });

  it("anonymises the user, keeps group history, frees the email", async () => {
    const [a, b] = [await signup("A"), await signup("Bea")];
    const g = await makeGroup(a, [b]);
    await a.post("/expenses").send({ description: "Pizza", amount: 20, groupId: g });
    await b.post(`/groups/${g}/record-payment`).send({ fromId: b.user.id, toId: a.user.id, amount: 10 });
    await b.post("/personal-expenses").send({ description: "Gym", amount: 50 });

    const res = await b.delete("/auth/account").send({ password: "Password123!" });
    expect(res.status).toBe(200);

    // session is gone and the old login no longer works
    expect((await b.get("/auth/me")).status).toBe(401);
    expect((await newAgent().post("/auth/login").send({ email: b.user.email, password: "Password123!" })).status).toBe(400);

    // the group still works for A, and B is no longer a member
    const group = (await a.get(`/groups/${g}`)).body;
    expect(group.members).toHaveLength(1);
    expect(group.expenses).toHaveLength(2);

    // cannot be found or added again, but the email can sign up fresh
    expect((await a.get(`/users?email=${encodeURIComponent(b.user.email)}`)).status).toBe(404);
    expect((await a.post(`/groups/${g}/members`).send({ userId: b.user.id })).status).toBe(400);
    const again = await newAgent().post("/auth/signup").send({ name: "Bea", email: b.user.email, password: "Password123!" });
    expect(again.status).toBe(201);
  });
});
