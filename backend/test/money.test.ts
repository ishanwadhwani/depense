import { describe, it, expect } from "vitest";
import { splitEqually, parseShares } from "../src/lib/groups";
import { computeSettlements } from "../src/lib/settlements";
import { parseAmountToPaise, toPaise } from "../src/lib/prisma";

describe("money helpers", () => {
  it("converts rupees to whole paise without float drift", () => {
    expect(toPaise(0.1 + 0.2)).toBe(30);
    expect(toPaise(100.1)).toBe(10010);
  });

  it("parses amounts and rejects bad ones", () => {
    expect(parseAmountToPaise("12.50")).toBe(1250);
    expect(parseAmountToPaise(0)).toBeNull();
    expect(parseAmountToPaise(-5)).toBeNull();
    expect(parseAmountToPaise("abc")).toBeNull();
    expect(parseAmountToPaise(10_000_001)).toBeNull(); // above ₹1 crore
    expect(parseAmountToPaise({})).toBeNull();
  });

  it("splits equally and always adds up exactly", () => {
    const parts = splitEqually(10000, ["a", "b", "c"]);
    expect(parts.map((p) => p.amountPaise)).toEqual([3334, 3333, 3333]);
    expect(parts.reduce((s, p) => s + p.amountPaise, 0)).toBe(10000);
  });

  it("validates custom shares", () => {
    const members = new Set(["a", "b"]);
    const ok = parseShares([{ userId: "a", amount: 33.33 }, { userId: "b", amount: 66.66 }], 10000, members);
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.shares.reduce((s, x) => s + x.amountPaise, 0)).toBe(10000);

    expect(parseShares([{ userId: "a", amount: 10 }], 10000, members).ok).toBe(false); // does not add up
    expect(parseShares([{ userId: "x", amount: 100 }], 10000, members).ok).toBe(false); // not a member
    expect(parseShares([{ userId: "a", amount: 200 }, { userId: "b", amount: -100 }], 10000, members).ok).toBe(false);
    expect(parseShares([{ userId: "a", amount: 50 }, { userId: "a", amount: 50 }], 10000, members).ok).toBe(false); // duplicate
  });
});

describe("settlements", () => {
  const members = [
    { userId: "a", user: { name: "Asha" } },
    { userId: "b", user: { name: "Bilal" } },
    { userId: "c", user: { name: "Chitra" } },
  ];

  it("works out who owes whom", () => {
    const expenses = [
      { paidById: "a", amountPaise: 30000, isPayment: false, expenseShare: [
        { userId: "a", amountPaise: 10000 }, { userId: "b", amountPaise: 10000 }, { userId: "c", amountPaise: 10000 },
      ] },
    ];
    const r = computeSettlements(members, expenses);
    expect(r.balances.find((b) => b.userId === "a")?.balance).toBe(200);
    expect(r.balances.find((b) => b.userId === "b")?.balance).toBe(-100);
    expect(r.settlementsSimplified).toHaveLength(2);
    expect(r.settlementsSimplified.every((s) => s.toId === "a" && s.amount === 100)).toBe(true);
  });

  it("a recorded payment reduces the debt", () => {
    const expenses = [
      { paidById: "a", amountPaise: 20000, isPayment: false, expenseShare: [
        { userId: "a", amountPaise: 10000 }, { userId: "b", amountPaise: 10000 },
      ] },
      { paidById: "b", amountPaise: 4000, isPayment: true, expenseShare: [{ userId: "a", amountPaise: 4000 }] },
    ];
    const r = computeSettlements(members, expenses);
    expect(r.balances.find((b) => b.userId === "b")?.balance).toBe(-60);
    expect(r.settlementsRaw).toEqual([
      { fromId: "b", fromName: "Bilal", toId: "a", toName: "Asha", amount: 60 },
    ]);
  });

  it("debts in opposite directions between two people cancel out", () => {
    const expenses = [
      { paidById: "a", amountPaise: 10000, isPayment: false, expenseShare: [{ userId: "b", amountPaise: 10000 }] },
      { paidById: "b", amountPaise: 3000, isPayment: false, expenseShare: [{ userId: "a", amountPaise: 3000 }] },
    ];
    const r = computeSettlements(members, expenses);
    expect(r.settlementsRaw).toEqual([
      { fromId: "b", fromName: "Bilal", toId: "a", toName: "Asha", amount: 70 },
    ]);
  });

  it("a full payment clears the detailed view too", () => {
    const expenses = [
      { paidById: "a", amountPaise: 5000, isPayment: false, expenseShare: [{ userId: "b", amountPaise: 5000 }] },
      { paidById: "b", amountPaise: 5000, isPayment: true, expenseShare: [{ userId: "a", amountPaise: 5000 }] },
    ];
    const r = computeSettlements(members, expenses);
    expect(r.settlementsRaw).toEqual([]);
    expect(r.settlementsSimplified).toEqual([]);
  });

  it("everyone settled means nothing to pay", () => {
    const r = computeSettlements(members, []);
    expect(r.settlementsSimplified).toEqual([]);
    expect(r.balances.every((b) => b.balance === 0)).toBe(true);
  });
});
