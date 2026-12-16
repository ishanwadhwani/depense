import type { DB } from "./prisma";
import { toPaise } from "./prisma";
import { netBalancesPaise } from "./settlements";

export const MAX_GROUP_MEMBERS = 50;

/**
 * Splits a total into n near-equal integer parts that add up exactly.
 * splitEqually(1000, 3) -> [334, 333, 333]
 */
export function splitEqually(totalPaise: number, userIds: string[]) {
  const n = userIds.length;
  const base = Math.floor(totalPaise / n);
  const remainder = totalPaise - base * n;
  return userIds.map((userId, i) => ({
    userId,
    amountPaise: base + (i < remainder ? 1 : 0),
  }));
}

type ShareResult =
  | { ok: true; shares: { userId: string; amountPaise: number }[] }
  | { ok: false; error: string };

/**
 * Validates user-supplied shares (in rupees) for a group expense and converts
 * them to paise. Shares must belong to group members, be non-negative and add
 * up to the total; a 1-paisa rounding gap is folded into the largest share.
 */
export function parseShares(
  raw: unknown,
  amountPaise: number,
  memberIds: Set<string>
): ShareResult {
  if (!Array.isArray(raw) || raw.length === 0) {
    return { ok: false, error: "Shares are required" };
  }
  if (raw.length > memberIds.size) {
    return { ok: false, error: "There are more shares than group members" };
  }
  const seen = new Set<string>();
  for (const s of raw) {
    const valid =
      s &&
      typeof s.userId === "string" &&
      memberIds.has(s.userId) &&
      !seen.has(s.userId) &&
      isFinite(Number(s.amount)) &&
      Number(s.amount) >= 0;
    if (!valid) {
      return {
        ok: false,
        error: "Each share must be a non-negative amount for a different group member",
      };
    }
    seen.add(s.userId);
  }

  const shares = raw.map((s: any) => ({
    userId: s.userId as string,
    amountPaise: toPaise(Number(s.amount)),
  }));
  const diff = amountPaise - shares.reduce((sum, s) => sum + s.amountPaise, 0);
  if (Math.abs(diff) > 1) {
    return { ok: false, error: "Shares must add up to the total amount" };
  }
  if (diff !== 0) {
    const largest = shares.reduce((a, b) => (b.amountPaise > a.amountPaise ? b : a));
    largest.amountPaise += diff;
  }
  return { ok: true, shares };
}

/** Member ids of a group, as a Set. */
export async function groupMemberIds(prisma: DB, groupId: string) {
  const members = await prisma.groupMember.findMany({
    where: { groupId },
    select: { userId: true },
  });
  return new Set(members.map((m) => m.userId));
}

/** Net balance in paise for every person who appears in the group. */
export async function groupNetBalances(prisma: DB, groupId: string) {
  const [members, expenses] = await Promise.all([
    prisma.groupMember.findMany({ where: { groupId }, select: { userId: true } }),
    prisma.expense.findMany({
      where: { groupId },
      select: {
        paidById: true,
        amountPaise: true,
        isPayment: true,
        expenseShare: { select: { userId: true, amountPaise: true } },
      },
    }),
  ]);
  return netBalancesPaise(members, expenses);
}

/**
 * Removes a member from a group. If nobody is left, the whole group and its
 * history are deleted. Caller must check the member is settled first.
 */
export async function removeMemberFromGroup(
  prisma: DB,
  groupId: string,
  userId: string
) {
  await prisma.groupMember.deleteMany({ where: { groupId, userId } });
  const remaining = await prisma.groupMember.count({ where: { groupId } });
  if (remaining === 0) await deleteGroupCompletely(prisma, groupId);
  return { groupDeleted: remaining === 0 };
}

export async function deleteGroupCompletely(prisma: DB, groupId: string) {
  await prisma.$transaction([
    prisma.expenseShare.deleteMany({ where: { expense: { groupId } } }),
    prisma.expense.deleteMany({ where: { groupId } }),
    prisma.groupMember.deleteMany({ where: { groupId } }),
    prisma.groupInvite.deleteMany({ where: { groupId } }),
    prisma.group.deleteMany({ where: { id: groupId } }),
  ]);
}

export const formatRupees = (paise: number) =>
  "₹" + (Math.abs(paise) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
