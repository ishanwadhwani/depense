import { fromPaise } from "./prisma";

/**
 * Group balance / settlement maths. Everything is computed in whole paise
 * (integers), so there is no floating-point drift; rupees only at the output.
 */

type Member = { userId: string; user?: { name?: string | null } | null };
type Expense = {
  paidById: string;
  amountPaise: number;
  isPayment: boolean;
  expenseShare: { userId: string; amountPaise: number }[];
};

export type Settlement = {
  fromId: string;
  fromName: string | null;
  toId: string;
  toName: string | null;
  amount: number; // rupees
};

/** Net paise per member: + means others owe them, - means they owe. */
export function netBalancesPaise(members: Member[], expenses: Expense[]) {
  const bal: Record<string, number> = {};
  for (const m of members) bal[m.userId] = 0;
  for (const exp of expenses) {
    bal[exp.paidById] = (bal[exp.paidById] || 0) + exp.amountPaise;
    for (const s of exp.expenseShare) {
      bal[s.userId] = (bal[s.userId] || 0) - s.amountPaise;
    }
  }
  return bal;
}

/**
 * @param formerNames names of people who left the group but still appear in
 *   its history, so the detailed view never shows a blank name.
 */
export function computeSettlements(
  members: Member[],
  expenses: Expense[],
  formerNames: Record<string, string | null> = {}
) {
  const nameOf = (id: string) =>
    members.find((m) => m.userId === id)?.user?.name ?? formerNames[id] ?? null;

  // 1) net balances
  const bal = netBalancesPaise(members, expenses);
  const balances = members.map((m) => ({
    userId: m.userId,
    name: m.user?.name ?? null,
    balance: fromPaise(bal[m.userId] || 0),
  }));

  // 2) pairwise debts. owed[toId][fromId] = paise fromId owes toId.
  //    A recorded payment "B paid A" is stored as paidBy B with a share for A,
  //    which is exactly "A now owes B" and cancels B's debt to A once the two
  //    directions are netted below.
  const owed: Record<string, Record<string, number>> = {};
  for (const exp of expenses) {
    const toId = exp.paidById;
    for (const s of exp.expenseShare) {
      const fromId = s.userId;
      if (s.amountPaise <= 0 || fromId === toId) continue;
      owed[toId] = owed[toId] || {};
      owed[toId][fromId] = (owed[toId][fromId] || 0) + s.amountPaise;
    }
  }

  // net each pair of people in both directions
  const settlementsRaw: Settlement[] = [];
  const done = new Set<string>();
  for (const a of Object.keys(owed)) {
    for (const b of Object.keys(owed[a])) {
      const key = a < b ? a + "|" + b : b + "|" + a;
      if (done.has(key)) continue;
      done.add(key);
      const net = (owed[a]?.[b] || 0) - (owed[b]?.[a] || 0); // >0: b owes a
      if (net === 0) continue;
      const [toId, fromId, p] = net > 0 ? [a, b, net] : [b, a, -net];
      settlementsRaw.push({
        fromId,
        fromName: nameOf(fromId),
        toId,
        toName: nameOf(toId),
        amount: fromPaise(p),
      });
    }
  }

  // 3) simplified: greedily match debtors to creditors from net balances
  const creditors: { id: string; paise: number }[] = [];
  const debtors: { id: string; paise: number }[] = [];
  for (const m of members) {
    const b = bal[m.userId] || 0;
    if (b > 0) creditors.push({ id: m.userId, paise: b });
    if (b < 0) debtors.push({ id: m.userId, paise: -b });
  }

  const settlementsSimplified: Settlement[] = [];
  let d = 0,
    c = 0;
  while (d < debtors.length && c < creditors.length) {
    const debtor = debtors[d];
    const creditor = creditors[c];
    const p = Math.min(debtor.paise, creditor.paise);
    if (p > 0) {
      settlementsSimplified.push({
        fromId: debtor.id,
        fromName: nameOf(debtor.id),
        toId: creditor.id,
        toName: nameOf(creditor.id),
        amount: fromPaise(p),
      });
    }
    debtor.paise -= p;
    creditor.paise -= p;
    if (debtor.paise <= 0) d++;
    if (creditor.paise <= 0) c++;
  }

  return { balances, settlementsRaw, settlementsSimplified };
}
