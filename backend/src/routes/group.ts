import { Router } from "express";
import { authMiddleware, AuthRequest } from "../middleware/authMiddleware";
import {
  publicUserSelect,
  isGroupMember,
  isNonEmptyText,
  dailyGroupTxCount,
  DAILY_GROUP_TX_LIMIT,
  dailyLimitMessage,
} from "../lib/security";
import { prisma, parseAmountToPaise, fromPaise } from "../lib/prisma";
import { computeSettlements } from "../lib/settlements";
import {
  MAX_GROUP_MEMBERS,
  groupNetBalances,
  removeMemberFromGroup,
  deleteGroupCompletely,
  formatRupees,
} from "../lib/groups";
import { inviteExpiry, inviteView, isExpired, newInviteToken } from "../lib/invites";

const router = Router();

/** Users that can be added to groups (not deleted accounts). */
const activeUser = { deletedAt: null };

/** Explains why someone cannot leave or be removed yet. */
const unsettledMessage = (who: "you" | "they", paise: number) => {
  const amount = formatRupees(paise);
  if (who === "you") {
    return paise < 0
      ? `You still owe ${amount} in this group. Settle up first, then you can leave.`
      : `You are still owed ${amount} in this group. Once that is paid back, you can leave.`;
  }
  return paise < 0
    ? `This member still owes ${amount}. They can be removed once they are settled.`
    : `This member is still owed ${amount}. They can be removed once they are settled.`;
};

/* ------------------------------ Create / list ------------------------------ */

router.post("/", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const { name, members } = req.body ?? {};

    if (!isNonEmptyText(name, 100)) {
      return res
        .status(400)
        .json({ error: "Group name must be 1 to 100 characters" });
    }

    const memberIds: string[] = Array.isArray(members)
      ? members.filter((m: unknown): m is string => typeof m === "string" && !!m)
      : [];

    const creatorId = req.user!.userId;
    if (!memberIds.includes(creatorId)) memberIds.unshift(creatorId);

    const uniqueMemberIds = Array.from(new Set(memberIds));
    if (uniqueMemberIds.length > MAX_GROUP_MEMBERS) {
      return res.status(400).json({
        error: "A group can have at most " + MAX_GROUP_MEMBERS + " members",
      });
    }
    const existing = await prisma.user.count({
      where: { id: { in: uniqueMemberIds }, ...activeUser },
    });
    if (existing !== uniqueMemberIds.length) {
      return res.status(400).json({ error: "One or more members do not exist" });
    }

    const group = await prisma.group.create({
      data: {
        name: name.trim(),
        members: { create: uniqueMemberIds.map((userId) => ({ userId })) },
      },
      include: { members: { include: { user: { select: publicUserSelect } } } },
    });

    res.status(201).json(group);
  } catch (error) {
    console.error("Group creation error:", error);
    res.status(500).json({ error: "Failed to create group" });
  }
});

/**
 * GET /groups: my groups, each with its members, my net balance (rupees,
 * positive = I get money back) and when something last happened in it.
 */
router.get("/", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.userId;
    const groups = await prisma.group.findMany({
      where: { members: { some: { userId } } },
      include: { members: { include: { user: { select: publicUserSelect } } } },
    });

    const groupIds = groups.map((g) => g.id);
    const expenses = await prisma.expense.findMany({
      where: { groupId: { in: groupIds } },
      select: {
        groupId: true,
        paidById: true,
        amountPaise: true,
        createdAt: true,
        expenseShare: { select: { userId: true, amountPaise: true } },
      },
    });

    const myBalance: Record<string, number> = {};
    const lastActivity: Record<string, Date> = {};
    for (const e of expenses) {
      const gid = e.groupId!;
      let delta = e.paidById === userId ? e.amountPaise : 0;
      for (const s of e.expenseShare) if (s.userId === userId) delta -= s.amountPaise;
      myBalance[gid] = (myBalance[gid] || 0) + delta;
      if (!lastActivity[gid] || e.createdAt > lastActivity[gid]) lastActivity[gid] = e.createdAt;
    }

    const result = groups.map((g) => ({
      ...g,
      myBalance: fromPaise(myBalance[g.id] || 0),
      lastActivityAt: lastActivity[g.id] ?? null,
    }));
    // Most recently active first; groups with no entries yet go last
    result.sort(
      (a, b) => (b.lastActivityAt?.getTime() ?? 0) - (a.lastActivityAt?.getTime() ?? 0)
    );
    res.json(result);
  } catch (err) {
    console.error("GET /groups error:", err);
    res.status(500).json({ error: "Failed to fetch groups" });
  }
});

/* --------------------------------- Read ---------------------------------- */

router.get("/:id", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;

    // 404 (not 403) so non-members cannot even confirm the group exists
    if (!(await isGroupMember(prisma, id, req.user!.userId))) {
      return res.status(404).json({ error: "Group not found" });
    }

    const group = await prisma.group.findUnique({
      where: { id },
      include: {
        members: { include: { user: { select: publicUserSelect } } },
        expenses: {
          include: {
            paidBy: { select: publicUserSelect },
            expenseShare: { include: { user: { select: publicUserSelect } } },
          },
        },
      },
    });

    if (!group) return res.status(404).json({ error: "Group not found" });
    res.json(group);
  } catch (err) {
    console.error("GET /groups/:id error:", err);
    res.status(500).json({ error: "Failed to fetch group" });
  }
});

router.get("/:groupId/expenses", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const { groupId } = req.params;

    if (!(await isGroupMember(prisma, groupId, req.user!.userId))) {
      return res.status(404).json({ error: "Group not found" });
    }

    const expenses = await prisma.expense.findMany({
      where: { groupId },
      include: {
        paidBy: { select: publicUserSelect },
        expenseShare: { include: { user: { select: publicUserSelect } } },
      },
      orderBy: { createdAt: "desc" },
    });

    return res.json(expenses);
  } catch (err) {
    console.error("GET group expenses error:", err);
    return res.status(500).json({ error: "Failed to fetch group expenses" });
  }
});

/**
 * GET /groups/:groupId/settlements
 * - balances: net per member
 * - settlementsRaw: pairwise debts after recorded payments
 * - settlementsSimplified: fewest transfers that settle everyone
 */
router.get("/:groupId/settlements", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const { groupId } = req.params;

    if (!(await isGroupMember(prisma, groupId, req.user!.userId))) {
      return res.status(404).json({ error: "Group not found" });
    }

    const group = await prisma.group.findUnique({
      where: { id: groupId },
      include: {
        members: { include: { user: { select: publicUserSelect } } },
        // ALL expenses (payments + normal); payments reduce debts
        expenses: { include: { expenseShare: true } },
      },
    });
    if (!group) return res.status(404).json({ error: "Group not found" });

    // people who left but still appear in the history
    const memberIds = new Set(group.members.map((m) => m.userId));
    const formerIds = new Set<string>();
    for (const e of group.expenses) {
      if (!memberIds.has(e.paidById)) formerIds.add(e.paidById);
      for (const s of e.expenseShare) if (!memberIds.has(s.userId)) formerIds.add(s.userId);
    }
    const formerNames: Record<string, string | null> = {};
    if (formerIds.size) {
      const former = await prisma.user.findMany({
        where: { id: { in: [...formerIds] } },
        select: { id: true, name: true },
      });
      for (const u of former) formerNames[u.id] = u.name;
    }

    const { balances, settlementsRaw, settlementsSimplified } = computeSettlements(
      group.members,
      group.expenses,
      formerNames
    );

    return res.json({ group: group.name, balances, settlementsRaw, settlementsSimplified });
  } catch (err) {
    console.error("Error calculating settlements:", err);
    return res
      .status(500)
      .json({ error: "Something went wrong while calculating settlements" });
  }
});

/* -------------------------------- Payments ------------------------------- */

/**
 * POST /groups/:groupId/record-payment
 * Records that fromId paid toId. Any member may record a payment between two
 * members (for example on their behalf), within the daily entry limit.
 */
router.post("/:groupId/record-payment", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const { groupId } = req.params;
    const { fromId, toId } = req.body ?? {};
    const amountPaise = parseAmountToPaise(req.body?.amount);

    if (
      typeof fromId !== "string" ||
      typeof toId !== "string" ||
      fromId === toId ||
      amountPaise === null
    ) {
      return res.status(400).json({ error: "Please choose who paid, who received it and the amount" });
    }

    const group = await prisma.group.findUnique({
      where: { id: groupId },
      include: { members: true },
    });
    const validUserIds = group?.members.map((m) => m.userId) ?? [];

    if (!group || !validUserIds.includes(req.user!.userId)) {
      return res.status(404).json({ error: "Group not found" });
    }
    if (!validUserIds.includes(fromId) || !validUserIds.includes(toId)) {
      return res.status(400).json({ error: "Both users must be in the group" });
    }

    const requesterId = req.user!.userId;
    if ((await dailyGroupTxCount(prisma, requesterId)) >= DAILY_GROUP_TX_LIMIT) {
      return res.status(429).json({ error: dailyLimitMessage });
    }

    const users = await prisma.user.findMany({
      where: { id: { in: [fromId, toId] } },
      select: { id: true, name: true },
    });
    const fromUser = users.find((u) => u.id === fromId);
    const toUser = users.find((u) => u.id === toId);

    const payment = await prisma.expense.create({
      data: {
        description: `${fromUser?.name || "Someone"} paid ${toUser?.name || "someone"}`,
        amountPaise,
        groupId,
        paidById: fromId,
        createdById: requesterId,
        isPayment: true,
        expenseShare: { create: { userId: toId, amountPaise } },
      },
      include: {
        paidBy: { select: publicUserSelect },
        expenseShare: { include: { user: { select: publicUserSelect } } },
        group: true,
      },
    });

    return res.json(payment);
  } catch (err) {
    console.error("POST record-payment error:", err);
    return res.status(500).json({ error: "Failed to record payment" });
  }
});

/* ------------------------------- Management ------------------------------ */

// Rename a group (any member)
router.patch("/:groupId", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const { groupId } = req.params;
    const { name } = req.body ?? {};

    if (!(await isGroupMember(prisma, groupId, req.user!.userId))) {
      return res.status(404).json({ error: "Group not found" });
    }
    if (!isNonEmptyText(name, 100)) {
      return res.status(400).json({ error: "Group name must be 1 to 100 characters" });
    }

    const group = await prisma.group.update({
      where: { id: groupId },
      data: { name: name.trim() },
      select: { id: true, name: true },
    });
    return res.json(group);
  } catch (err) {
    console.error("PATCH group error:", err);
    return res.status(500).json({ error: "Failed to rename group" });
  }
});

// Add a member (any member can add someone)
router.post("/:groupId/members", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const { groupId } = req.params;
    const { userId } = req.body ?? {};

    if (!(await isGroupMember(prisma, groupId, req.user!.userId))) {
      return res.status(404).json({ error: "Group not found" });
    }
    if (typeof userId !== "string" || !userId) {
      return res.status(400).json({ error: "Please choose a person to add" });
    }

    const user = await prisma.user.findFirst({
      where: { id: userId, ...activeUser },
      select: publicUserSelect,
    });
    if (!user) return res.status(400).json({ error: "That user does not exist" });

    if (await isGroupMember(prisma, groupId, userId)) {
      return res.status(409).json({ error: "This person is already in the group" });
    }
    const count = await prisma.groupMember.count({ where: { groupId } });
    if (count >= MAX_GROUP_MEMBERS) {
      return res.status(400).json({
        error: "A group can have at most " + MAX_GROUP_MEMBERS + " members",
      });
    }

    const member = await prisma.groupMember.create({
      data: { groupId, userId },
      include: { user: { select: publicUserSelect } },
    });
    return res.status(201).json(member);
  } catch (err) {
    console.error("POST group member error:", err);
    return res.status(500).json({ error: "Failed to add member" });
  }
});

/* ------------------------------ Invite link ------------------------------ */

// The group's current link, or null when there is none (or it has expired).
router.get("/:groupId/invite", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const { groupId } = req.params;
    if (!(await isGroupMember(prisma, groupId, req.user!.userId))) {
      return res.status(404).json({ error: "Group not found" });
    }
    const invite = await prisma.groupInvite.findUnique({ where: { groupId } });
    return res.json({ invite: invite && !isExpired(invite) ? inviteView(invite) : null });
  } catch (err) {
    console.error("GET group invite error:", err);
    return res.status(500).json({ error: "Failed to load the invite link" });
  }
});

// Make a link. If one exists it is replaced, so the old link stops working.
router.post("/:groupId/invite", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const { groupId } = req.params;
    const userId = req.user!.userId;
    if (!(await isGroupMember(prisma, groupId, userId))) {
      return res.status(404).json({ error: "Group not found" });
    }
    const data = { token: newInviteToken(), expiresAt: inviteExpiry(), createdById: userId, createdAt: new Date() };
    const invite = await prisma.groupInvite.upsert({
      where: { groupId },
      create: { groupId, ...data },
      update: data,
    });
    return res.status(201).json({ invite: inviteView(invite) });
  } catch (err) {
    console.error("POST group invite error:", err);
    return res.status(500).json({ error: "Failed to make an invite link" });
  }
});

// Turn the link off.
router.delete("/:groupId/invite", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const { groupId } = req.params;
    if (!(await isGroupMember(prisma, groupId, req.user!.userId))) {
      return res.status(404).json({ error: "Group not found" });
    }
    await prisma.groupInvite.deleteMany({ where: { groupId } });
    return res.json({ ok: true });
  } catch (err) {
    console.error("DELETE group invite error:", err);
    return res.status(500).json({ error: "Failed to turn off the invite link" });
  }
});

// Remove another member (only when that person is settled)
router.delete(
  "/:groupId/members/:userId",
  authMiddleware,
  async (req: AuthRequest, res) => {
    try {
      const { groupId, userId } = req.params;
      const requesterId = req.user!.userId;

      if (!(await isGroupMember(prisma, groupId, requesterId))) {
        return res.status(404).json({ error: "Group not found" });
      }
      if (userId === requesterId) {
        return res.status(400).json({ error: "To remove yourself, use Leave group" });
      }
      if (!(await isGroupMember(prisma, groupId, userId))) {
        return res.status(404).json({ error: "This person is not in the group" });
      }

      const balance = (await groupNetBalances(prisma, groupId))[userId] || 0;
      if (balance !== 0) {
        return res.status(409).json({ error: unsettledMessage("they", balance) });
      }

      await removeMemberFromGroup(prisma, groupId, userId);
      return res.json({ ok: true });
    } catch (err) {
      console.error("DELETE group member error:", err);
      return res.status(500).json({ error: "Failed to remove member" });
    }
  }
);

// Leave a group (only when settled). The last member leaving deletes it.
router.post("/:groupId/leave", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const { groupId } = req.params;
    const userId = req.user!.userId;

    if (!(await isGroupMember(prisma, groupId, userId))) {
      return res.status(404).json({ error: "Group not found" });
    }

    const balance = (await groupNetBalances(prisma, groupId))[userId] || 0;
    if (balance !== 0) {
      return res.status(409).json({ error: unsettledMessage("you", balance), balance: balance / 100 });
    }

    const { groupDeleted } = await removeMemberFromGroup(prisma, groupId, userId);
    return res.json({ ok: true, groupDeleted });
  } catch (err) {
    console.error("POST leave group error:", err);
    return res.status(500).json({ error: "Failed to leave group" });
  }
});

// Delete a group (any member, only when everyone is settled)
router.delete("/:groupId", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const { groupId } = req.params;

    if (!(await isGroupMember(prisma, groupId, req.user!.userId))) {
      return res.status(404).json({ error: "Group not found" });
    }

    const balances = await groupNetBalances(prisma, groupId);
    if (Object.values(balances).some((b) => b !== 0)) {
      return res.status(409).json({
        error: "Everyone needs to be settled before this group can be deleted.",
      });
    }

    await deleteGroupCompletely(prisma, groupId);
    return res.json({ ok: true });
  } catch (err) {
    console.error("DELETE group error:", err);
    return res.status(500).json({ error: "Failed to delete group" });
  }
});

export default router;
