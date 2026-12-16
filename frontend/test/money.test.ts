import { describe, expect, it } from "vitest";
import {
  balanceText,
  detectEqualSplit,
  formatINR,
  parseAmount,
  shortBalanceText,
  splitEqually,
  sumAmounts,
  toneOf,
} from "@/utils/money";

describe("formatINR", () => {
  it("uses Indian digit grouping and two decimals", () => {
    expect(formatINR(123456.5)).toBe("₹1,23,456.50");
    expect(formatINR(0)).toBe("₹0.00");
  });

  it("never shows a minus sign; direction is said in words", () => {
    expect(formatINR(-40)).toBe("₹40.00");
  });
});

describe("balance wording", () => {
  it("says who gets money back and who owes", () => {
    expect(balanceText(150, "you")).toBe("You get back ₹150.00");
    expect(balanceText(-40, "you")).toBe("You owe ₹40.00");
    expect(balanceText(0, "you")).toBe("You are settled up");
    expect(balanceText(12.5, "Priya")).toBe("Priya gets back ₹12.50");
    expect(balanceText(-12.5, "Priya")).toBe("Priya owes ₹12.50");
    expect(balanceText(0, "Priya")).toBe("Priya is settled up");
  });

  it("has a short form for rows that already show the name", () => {
    expect(shortBalanceText(5, false)).toBe("gets back ₹5.00");
    expect(shortBalanceText(-5, true)).toBe("you owe ₹5.00");
    expect(shortBalanceText(0)).toBe("settled up");
  });

  it("treats anything under half a paisa as settled", () => {
    expect(toneOf(0.004)).toBe("zero");
    expect(toneOf(-0.004)).toBe("zero");
    expect(toneOf(0.01)).toBe("pos");
    expect(toneOf(-0.01)).toBe("neg");
  });
});

describe("parseAmount", () => {
  it("accepts normal amounts, commas and the rupee sign", () => {
    expect(parseAmount("250")).toBe(250);
    expect(parseAmount("1,250.5")).toBe(1250.5);
    expect(parseAmount("₹ 99.99")).toBe(99.99);
  });

  it("rejects bad input", () => {
    for (const bad of ["", "0", "-5", "abc", "1.234", "1e3", "10000001"]) {
      expect(parseAmount(bad)).toBeNull();
    }
  });
});

describe("splitEqually", () => {
  it("adds up exactly, extra paise go to the first people", () => {
    const parts = splitEqually(100, ["a", "b", "c"]);
    expect(parts).toEqual([
      { userId: "a", amount: 33.34 },
      { userId: "b", amount: 33.33 },
      { userId: "c", amount: 33.33 },
    ]);
    expect(sumAmounts(parts.map((p) => p.amount))).toBe(100);
  });

  it("works for amounts that do not divide evenly in paise", () => {
    const parts = splitEqually(0.05, ["a", "b"]);
    expect(parts.map((p) => p.amount)).toEqual([0.03, 0.02]);
  });

  it("returns nothing for nobody", () => {
    expect(splitEqually(10, [])).toEqual([]);
  });
});

describe("sumAmounts", () => {
  it("does not drift like floating point", () => {
    expect(0.1 + 0.2).not.toBe(0.3);
    expect(sumAmounts([0.1, 0.2])).toBe(0.3);
  });
});

describe("detectEqualSplit", () => {
  it("recognises an equal split, ignoring people left at zero", () => {
    expect(
      detectEqualSplit([
        { userId: "a", amount: 33.34 },
        { userId: "b", amount: 33.33 },
        { userId: "c", amount: 0 },
      ])
    ).toEqual(["a", "b"]);
  });

  it("returns null for uneven splits", () => {
    expect(detectEqualSplit([{ userId: "a", amount: 70 }, { userId: "b", amount: 30 }])).toBeNull();
    expect(detectEqualSplit([])).toBeNull();
  });
});
