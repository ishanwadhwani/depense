/**
 * Money helpers. The API sends amounts in rupees (numbers with up to two
 * decimals); all arithmetic here is done in whole paise to avoid floating
 * point drift.
 */

/** Largest amount the backend accepts for one entry: ₹1 crore. */
export const MAX_AMOUNT = 10_000_000;

export const toPaise = (rupees: number) => Math.round(rupees * 100);
export const fromPaise = (paise: number) => paise / 100;

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const inrWhole = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/** "₹1,23,456.50". Always positive: the sign is said in words elsewhere. */
export function formatINR(rupees: number, opts: { whole?: boolean } = {}) {
  const value = Math.abs(rupees || 0);
  return (opts.whole ? inrWhole : inr).format(value);
}

export type Tone = "pos" | "neg" | "zero";

/** Anything smaller than half a paisa counts as settled. */
export function toneOf(balance: number): Tone {
  if (balance >= 0.005) return "pos";
  if (balance <= -0.005) return "neg";
  return "zero";
}

/**
 * Plain-language balance. who = "you" for the signed-in user, otherwise
 * the person's name.
 *   balanceText(150, "you")   -> "You get back ₹150.00"
 *   balanceText(-40, "Priya") -> "Priya owes ₹40.00"
 */
export function balanceText(balance: number, who: "you" | string) {
  const tone = toneOf(balance);
  const amount = formatINR(balance);
  if (who === "you") {
    if (tone === "pos") return `You get back ${amount}`;
    if (tone === "neg") return `You owe ${amount}`;
    return "You are settled up";
  }
  if (tone === "pos") return `${who} gets back ${amount}`;
  if (tone === "neg") return `${who} owes ${amount}`;
  return `${who} is settled up`;
}

/**
 * Parses what someone typed into an amount field. Accepts "1,250.5" style
 * input. Returns null when the value is empty, not a number, has more than
 * two decimals, is zero or less, or is above the limit.
 */
export function parseAmount(input: string | number): number | null {
  const text = String(input ?? "").replace(/[,\s₹]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const value = Number(text);
  if (!isFinite(value) || value <= 0 || value > MAX_AMOUNT) return null;
  return value;
}

/**
 * Splits a total into near-equal parts that add up exactly. The first people
 * in the list absorb the leftover paise, the same way the backend does it.
 *   splitEqually(100, ["a", "b", "c"]) -> a 33.34, b 33.33, c 33.33
 */
export function splitEqually(total: number, userIds: string[]) {
  const totalPaise = toPaise(total);
  const n = userIds.length;
  if (n === 0) return [];
  const base = Math.floor(totalPaise / n);
  const remainder = totalPaise - base * n;
  return userIds.map((userId, i) => ({
    userId,
    amount: fromPaise(base + (i < remainder ? 1 : 0)),
  }));
}

/** Sum of amounts in rupees, added up in paise. */
export function sumAmounts(values: number[]) {
  return fromPaise(values.reduce((s, v) => s + toPaise(v || 0), 0));
}

/**
 * If the non-zero shares of an expense are an equal split (to within a paisa),
 * returns the ids of the people included. Otherwise returns null. Used to
 * reopen an expense for editing in the same mode it was created in.
 */
export function detectEqualSplit(
  shares: { userId: string; amount: number }[]
): string[] | null {
  const included = shares.filter((s) => toPaise(s.amount) > 0);
  if (included.length === 0) return null;
  const paise = included.map((s) => toPaise(s.amount));
  const max = Math.max(...paise);
  const min = Math.min(...paise);
  return max - min <= 1 ? included.map((s) => s.userId) : null;
}

/**
 * Shorter form for rows that already show the person's name.
 *   shortBalanceText(150, false) -> "gets back ₹150.00"
 *   shortBalanceText(-40, true)  -> "you owe ₹40.00"
 */
export function shortBalanceText(balance: number, isYou = false) {
  const tone = toneOf(balance);
  const amount = formatINR(balance);
  if (tone === "pos") return `${isYou ? "you get back" : "gets back"} ${amount}`;
  if (tone === "neg") return `${isYou ? "you owe" : "owes"} ${amount}`;
  return "settled up";
}
