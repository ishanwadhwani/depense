import { describe, it, expect } from "vitest";
import { signup, makeGroup } from "./helpers";

const sum = (shares: { amountPaise: number }[]) => shares.reduce((s, x) => s + x.amountPaise, 0);

describe("adding group expenses", () => {
  it("splits equally between all members when no split is given", async () => {
    const [a, b, c] = [await signup("A"), await signup("B"), await signup("C")];
    const g = await makeGroup(a, [b, c]);
    const res = await a.post("/expenses").send({ description: "Hotel", amount: 100, groupId: g });

    expect(res.status).toBe(201);
    expect(res.body.amount).toBe(100);
    expect(res.body.expenseShare).toHaveLength(3);
    expect(sum(res.body.expenseShare)).toBe(10000);
  });

  it("accepts a custom split that adds up", async () => {
    const [a, b] = [await signup("A"), await signup("B")];
    const g = await makeGroup(a, [b]);
    const res = await a.post("/expenses").send({
      description: "Fuel", amount: 100, groupId: g,
      shares: [{ userId: a.user.id, amount: 33.33 }, { userId: b.user.id, amount: 66.66 }],
    });
    expect(res.status).toBe(201);
    expect(sum(res.body.expenseShare)).toBe(10000);
  });

  it("rejects bad splits, outsiders and bad amounts", async () => {
    const [a, b, out] = [await signup("A"), await signup("B"), await signup("Out")];
    const g = await makeGroup(a, [b]);
    const post = (who: typeof a, body: object) => who.post("/expenses").send({ description: "x", groupId: g, ...body });

    expect((await post(a, { amount: 100, shares: [{ userId: a.user.id, amount: 10 }] })).status).toBe(400);
    expect((await post(a, { amount: 1, shares: [{ userId: a.user.id, amount: 1001 }, { userId: b.user.id, amount: -1000 }] })).status).toBe(400);
    expect((await post(a, { amount: 10, shares: [{ userId: out.user.id, amount: 10 }] })).status).toBe(400);
    expect((await post(out, { amount: 10 })).status).toBe(403);
    expect((await post(a, { amount: 0 })).status).toBe(400);
    expect((await post(a, { amount: 10_000_001 })).status).toBe(400);
    expect((await a.post("/expenses").send({ description: "x".repeat(201), amount: 5 })).status).toBe(400);
  });

  it("lets a member record an expense paid by someone else", async () => {
    const [a, b] = [await signup("A"), await signup("B")];
    const g = await makeGroup(a, [b]);
    const res = await b.post("/expenses").send({ description: "Taxi", amount: 30, groupId: g, paidById: a.user.id });
    expect(res.status).toBe(201);
    expect(res.body.paidBy.id).toBe(a.user.id);
  });
});

describe("editing expenses", () => {
  it("changing the amount re-splits it", async () => {
    const [a, b] = [await signup("A"), await signup("B")];
    const g = await makeGroup(a, [b]);
    const e = (await a.post("/expenses").send({ description: "Lunch", amount: 100, groupId: g })).body;

    const res = await a.patch(`/expenses/${e.id}`).send({ description: "Team lunch", amount: 250 });
    expect(res.status).toBe(200);
    expect(res.body.description).toBe("Team lunch");
    expect(res.body.amount).toBe(250);
    expect(sum(res.body.expenseShare)).toBe(25000);
  });

  it("can change the payer and the split", async () => {
    const [a, b] = [await signup("A"), await signup("B")];
    const g = await makeGroup(a, [b]);
    const e = (await a.post("/expenses").send({ description: "Tickets", amount: 100, groupId: g })).body;
    const res = await a.patch(`/expenses/${e.id}`).send({
      paidById: b.user.id,
      shares: [{ userId: a.user.id, amount: 100 }, { userId: b.user.id, amount: 0 }],
    });
    expect(res.status).toBe(200);
    expect(res.body.paidBy.id).toBe(b.user.id);
    const s = (await a.get(`/groups/${g}/settlements`)).body;
    expect(s.balances.find((x: { userId: string }) => x.userId === a.user.id).balance).toBe(-100);
  });

  it("only the payer or the person who added it may edit", async () => {
    const [a, b] = [await signup("A"), await signup("B")];
    const g = await makeGroup(a, [b]);
    const e = (await a.post("/expenses").send({ description: "Gift", amount: 10, groupId: g })).body;
    expect((await b.patch(`/expenses/${e.id}`).send({ amount: 1 })).status).toBe(403);
  });

  it("payments cannot be edited", async () => {
    const [a, b] = [await signup("A"), await signup("B")];
    const g = await makeGroup(a, [b]);
    const p = (await b.post(`/groups/${g}/record-payment`).send({ fromId: b.user.id, toId: a.user.id, amount: 5 })).body;
    expect((await b.patch(`/expenses/${p.id}`).send({ amount: 1 })).status).toBe(400);
  });

  it("personal expenses can be edited", async () => {
    const a = await signup("A");
    const e = (await a.post("/personal-expenses").send({ description: "Coffee", amount: 3.5 })).body;
    const res = await a.patch(`/expenses/${e.id}`).send({ amount: 4 });
    expect(res.status).toBe(200);
    expect(res.body.amount).toBe(4);
  });
});

describe("deleting expenses", () => {
  it("the payer or the person who added it can delete, others cannot", async () => {
    const [a, b, c] = [await signup("A"), await signup("B"), await signup("C")];
    const g = await makeGroup(a, [b, c]);
    const e = (await b.post("/expenses").send({ description: "Cab", amount: 30, groupId: g, paidById: a.user.id })).body;
    expect((await c.delete(`/expenses/${e.id}`)).status).toBe(403);
    expect((await b.delete(`/expenses/${e.id}`)).status).toBe(200);
  });
});

describe("daily limit", () => {
  it("allows 7 group entries a day, then blocks", async () => {
    const [a, b] = [await signup("A"), await signup("B")];
    const g = await makeGroup(a, [b]);
    const codes: number[] = [];
    for (let i = 0; i < 7; i++) {
      codes.push((await a.post("/expenses").send({ description: "e" + i, amount: 1, groupId: g })).status);
    }
    expect(codes.every((c) => c === 201)).toBe(true);

    const eighth = await a.post("/expenses").send({ description: "e8", amount: 1, groupId: g });
    expect(eighth.status).toBe(429);
    expect(eighth.body.error).toMatch(/Daily limit/);
    expect((await a.post(`/groups/${g}/record-payment`).send({ fromId: a.user.id, toId: b.user.id, amount: 1 })).status).toBe(429);

    // personal expenses and other people are not affected
    expect((await a.post("/personal-expenses").send({ description: "Lunch", amount: 10 })).status).toBe(201);
    expect((await b.post("/expenses").send({ description: "b", amount: 1, groupId: g })).status).toBe(201);
  });
});

describe("profile stats", () => {
  it("adds up what you are owed and what you owe", async () => {
    const [a, b] = [await signup("A"), await signup("B")];
    const g = await makeGroup(a, [b]);
    await a.post("/expenses").send({ description: "Rent", amount: 1000, groupId: g });
    const stats = (await a.get("/profile/stats")).body;
    expect(stats.totalReceivable).toBe(500);
    expect(stats.net).toEqual({ type: "owed", amount: 500 });
    expect((await b.get("/profile/stats")).body.net).toEqual({ type: "owes", amount: 500 });
  });
});
