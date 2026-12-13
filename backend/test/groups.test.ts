import { describe, it, expect } from "vitest";
import { signup, makeGroup } from "./helpers";

describe("group access", () => {
  it("only members can see a group", async () => {
    const [a, b, outsider] = [await signup("A"), await signup("B"), await signup("Out")];
    const g = await makeGroup(a, [b]);

    expect((await b.get(`/groups/${g}`)).status).toBe(200);
    for (const path of [`/groups/${g}`, `/groups/${g}/expenses`, `/groups/${g}/settlements`]) {
      expect((await outsider.get(path)).status).toBe(404);
    }
    expect((await outsider.post(`/groups/${g}/record-payment`).send({ fromId: b.user.id, toId: a.user.id, amount: 5 })).status).toBe(404);
  });

  it("rejects members that do not exist", async () => {
    const a = await signup("A");
    expect((await a.post("/groups").send({ name: "X", members: ["nope"] })).status).toBe(400);
  });
});

describe("group list", () => {
  it("shows my balance in each group, without password hashes", async () => {
    const [a, b] = [await signup("A"), await signup("B")];
    const g = await makeGroup(a, [b]);
    const quiet = await makeGroup(a, [], "Quiet");
    await a.post("/expenses").send({ description: "Dinner", amount: 300, groupId: g });

    const listA = (await a.get("/groups")).body;
    const listB = (await b.get("/groups")).body;
    expect(listA.map((x: { id: string }) => x.id)).toEqual([g, quiet]);
    expect(listA[0].myBalance).toBe(150);
    expect(listA[1].myBalance).toBe(0);
    expect(listA[1].lastActivityAt).toBeNull();
    expect(listB[0].myBalance).toBe(-150);
    expect(listA[0].members[0].user.name).toBeTruthy();
    expect(JSON.stringify(listA)).not.toContain("password");
  });
});

describe("managing a group", () => {
  it("any member can rename it", async () => {
    const [a, b] = [await signup("A"), await signup("B")];
    const g = await makeGroup(a, [b]);
    const res = await b.patch(`/groups/${g}`).send({ name: "  Goa 2026 " });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe("Goa 2026");
    expect((await b.patch(`/groups/${g}`).send({ name: "" })).status).toBe(400);
  });

  it("adds members, but not twice", async () => {
    const [a, b] = [await signup("A"), await signup("B")];
    const g = await makeGroup(a);
    expect((await a.post(`/groups/${g}/members`).send({ userId: b.user.id })).status).toBe(201);
    expect((await a.post(`/groups/${g}/members`).send({ userId: b.user.id })).status).toBe(409);
    expect((await b.get(`/groups/${g}`)).status).toBe(200);
  });

  it("removes a member only once they are settled", async () => {
    const [a, b] = [await signup("A"), await signup("B")];
    const g = await makeGroup(a, [b]);
    await a.post("/expenses").send({ description: "Dinner", amount: 100, groupId: g });

    const blocked = await a.delete(`/groups/${g}/members/${b.user.id}`);
    expect(blocked.status).toBe(409);
    expect(blocked.body.error).toMatch(/owes ₹50\.00/);

    await b.post(`/groups/${g}/record-payment`).send({ fromId: b.user.id, toId: a.user.id, amount: 50 });
    expect((await a.delete(`/groups/${g}/members/${b.user.id}`)).status).toBe(200);
    expect((await b.get(`/groups/${g}`)).status).toBe(404);
  });
});

describe("leaving a group", () => {
  it("is blocked while you owe money, allowed once settled", async () => {
    const [a, b] = [await signup("A"), await signup("B")];
    const g = await makeGroup(a, [b]);
    await a.post("/expenses").send({ description: "Cab", amount: 300, groupId: g });

    const owes = await b.post(`/groups/${g}/leave`);
    expect(owes.status).toBe(409);
    expect(owes.body.error).toMatch(/You still owe ₹150\.00/);

    const owed = await a.post(`/groups/${g}/leave`);
    expect(owed.status).toBe(409);
    expect(owed.body.error).toMatch(/You are still owed ₹150\.00/);

    await b.post(`/groups/${g}/record-payment`).send({ fromId: b.user.id, toId: a.user.id, amount: 150 });
    const left = await b.post(`/groups/${g}/leave`);
    expect(left.status).toBe(200);
    expect(left.body.groupDeleted).toBe(false);
    expect((await b.get(`/groups/${g}`)).status).toBe(404);

    // history still shows the former member's name
    const s = await a.get(`/groups/${g}/settlements`);
    expect(s.status).toBe(200);
  });

  it("the last member leaving deletes the group", async () => {
    const a = await signup("Solo");
    const g = await makeGroup(a);
    const res = await a.post(`/groups/${g}/leave`);
    expect(res.body.groupDeleted).toBe(true);
    expect((await a.get("/groups")).body).toHaveLength(0);
  });
});

describe("deleting a group", () => {
  it("only when everyone is settled", async () => {
    const [a, b] = [await signup("A"), await signup("B")];
    const g = await makeGroup(a, [b]);
    await a.post("/expenses").send({ description: "Snacks", amount: 40, groupId: g });

    expect((await b.delete(`/groups/${g}`)).status).toBe(409);
    await b.post(`/groups/${g}/record-payment`).send({ fromId: b.user.id, toId: a.user.id, amount: 20 });
    expect((await b.delete(`/groups/${g}`)).status).toBe(200);
    expect((await a.get(`/groups/${g}`)).status).toBe(404);
  });
});
