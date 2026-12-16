import { PrismaClient } from "@prisma/client";

/**
 * Money is stored as whole paise (Int) in `amountPaise`.
 * This shared client adds a computed `amount` field in rupees to every
 * Expense / ExpenseShare it reads, so API responses keep the same shape
 * (`amount: 12.5`) the frontend already expects.
 *
 * Rules:
 *  - WRITE with `amountPaise: toPaise(rupees)`.
 *  - Do maths (sums, balances) on `amountPaise` (integers), then `fromPaise`.
 */
export const prisma = new PrismaClient().$extends({
  result: {
    expense: {
      amount: {
        needs: { amountPaise: true },
        compute: (e) => fromPaise(e.amountPaise),
      },
    },
    expenseShare: {
      amount: {
        needs: { amountPaise: true },
        compute: (s) => fromPaise(s.amountPaise),
      },
    },
  },
});

export type DB = typeof prisma;

/** Largest single amount accepted: ₹1,00,00,000 (fits safely in a 32-bit Int). */
export const MAX_AMOUNT_PAISE = 1_000_000_000;

export const toPaise = (rupees: number) => Math.round(rupees * 100);
export const fromPaise = (paise: number) => paise / 100;

/** Parses a user-supplied rupee amount; returns paise, or null if invalid. */
export function parseAmountToPaise(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  const n = Number(value);
  if (!isFinite(n)) return null;
  const paise = toPaise(n);
  if (paise <= 0 || paise > MAX_AMOUNT_PAISE) return null;
  return paise;
}
