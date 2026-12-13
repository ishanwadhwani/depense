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
import { prisma, fromPaise, parseAmountToPaise } from "../lib/prisma";
import { parseShares, splitEqually, groupMemberIds } from "../lib/groups";

const router = Router();

const expenseInclude = {
  group: true,
  paidBy: { select: publicUserSelect },
  expenseShare: { include: { user: { select: publicUserSelect } } },
} as const;

// Get all expenses paid by the logged-in user
router.get("/", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const expenses = await prisma.expense.findMany({
      where: { paidById: req.user!.userId },
      include: expenseInclude,
      orderBy: { createdAt: "desc" },
    });

    res.json(expenses);
  } catch (error) {
    console.error("Fetch expenses error:", error);
    res
      .status(500)
      .json({ error: "Something went wrong while fetching expenses" });
  }
});

// Get single expense
router.get("/:id", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;

    const expense = await prisma.expense.findUnique({
      where: { id },
      include: { group: true, paidBy: { select: publicUserSelect } },
    });

    if (!expense || expense.paidById !== req.user!.userId) {
      return res
        .status(404)
        .json({ error: "Expense not found" });
    }

    res.json(expense);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ error: "Something went wrong while fetching expense" });
  }
});

// Create an expense (personal, or in a group with optional split shares)
router.post("/", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const { description, amount, groupId, shares, paidById } = req.body ?? {};

    if (!description || amount === undefined || amount === null) {
      return res.status(400).json({
        error: "Please add a description and an amount",
      });
    }
    if (
      !isNonEmptyText(description) ||
      (groupId != null && typeof groupId !== "string")
    ) {
      return res
        .status(400)
        .json({ error: "Description must be 1 to 200 characters" });
    }

    const amountPaise = parseAmountToPaise(amount);
    if (amountPaise === null) {
      return res
        .status(400)
        .json({ error: "Amount must be between ₹0.01 and ₹1,00,00,000" });
    }

    const requesterId = req.user!.userId;
    let payerId = requesterId;

    // Any group expense requires the requester to be a member of that group.
    let memberIds = new Set<string>();
    if (groupId) {
      const members = await prisma.groupMember.findMany({
        where: { groupId },
        select: { userId: true },
      });
      memberIds = new Set(members.map((m) => m.userId));
      if (!memberIds.has(requesterId)) {
        return res
          .status(403)
          .json({ error: "You must be a member of the group to add expenses" });
      }

      if ((await dailyGroupTxCount(prisma, requesterId)) >= DAILY_GROUP_TX_LIMIT) {
        return res.status(429).json({ error: dailyLimitMessage });
      }
    }

    if (paidById) {
      if (!groupId) {
        return res
          .status(400)
          .json({ error: "Only group expenses can have a different payer" });
      }
      if (typeof paidById !== "string" || !memberIds.has(paidById)) {
        return res
          .status(400)
          .json({ error: "The payer must be a member of this group" });
      }
      payerId = paidById;
    }

    // Group expenses always have shares. No split chosen = equal split
    // between all current members, so balances always add up.
    let sharesPaise: { userId: string; amountPaise: number }[] = [];
    if (groupId) {
      if (Array.isArray(shares) && shares.length > 0) {
        const parsed = parseShares(shares, amountPaise, memberIds);
        if (!parsed.ok) return res.status(400).json({ error: parsed.error });
        sharesPaise = parsed.shares;
      } else {
        sharesPaise = splitEqually(amountPaise, [...memberIds]);
      }
    } else if (Array.isArray(shares) && shares.length > 0) {
      return res.status(400).json({ error: "Only group expenses can be split" });
    }

    const expense = await prisma.expense.create({
      data: {
        description: description.trim(),
        amountPaise,
        groupId: groupId ?? null,
        paidById: payerId,
        createdById: requesterId,
        ...(sharesPaise.length ? { expenseShare: { create: sharesPaise } } : {}),
      },
      include: expenseInclude,
    });

    return res.status(201).json(expense);
  } catch (err) {
    console.error("Create expense error:", err);
    return res.status(500).json({ error: "Something went wrong" });
  }
});

/**
 * Edit an expense. Allowed for the payer or whoever entered it.
 * Body (all optional): description, amount, paidById (group only),
 * shares (group only). Changing a group amount without new shares
 * re-splits it equally between current members.
 */
router.patch("/:id", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const { description, amount, paidById, shares } = req.body ?? {};

    const expense = await prisma.expense.findUnique({
      where: { id },
      include: { expenseShare: true },
    });
    if (!expense) return res.status(404).json({ error: "Expense not found" });

    if (expense.paidById !== userId && expense.createdById !== userId) {
      return res.status(403).json({
        error: "Only the payer or the person who added this can edit it",
      });
    }
    if (expense.isPayment) {
      return res.status(400).json({
        error: "Payments cannot be edited. Delete it and record it again.",
      });
    }

    let memberIds = new Set<string>();
    if (expense.groupId) {
      memberIds = await groupMemberIds(prisma, expense.groupId);
      if (!memberIds.has(userId)) {
        return res.status(403).json({ error: "You are no longer in this group" });
      }
    }

    const data: {
      description?: string;
      amountPaise?: number;
      paidById?: string;
    } = {};

    if (description !== undefined) {
      if (!isNonEmptyText(description)) {
        return res.status(400).json({ error: "Description must be 1 to 200 characters" });
      }
      data.description = description.trim();
    }

    let amountPaise = expense.amountPaise;
    if (amount !== undefined) {
      const parsed = parseAmountToPaise(amount);
      if (parsed === null) {
        return res
          .status(400)
          .json({ error: "Amount must be between ₹0.01 and ₹1,00,00,000" });
      }
      amountPaise = parsed;
      data.amountPaise = parsed;
    }

    if (paidById !== undefined) {
      if (!expense.groupId) {
        return res.status(400).json({ error: "Only group expenses have a payer to change" });
      }
      if (typeof paidById !== "string" || !memberIds.has(paidById)) {
        return res.status(400).json({ error: "The payer must be a member of this group" });
      }
      data.paidById = paidById;
    }

    // Work out the new shares for group expenses
    let newShares: { userId: string; amountPaise: number }[] | null = null;
    if (expense.groupId) {
      if (Array.isArray(shares) && shares.length > 0) {
        const parsed = parseShares(shares, amountPaise, memberIds);
        if (!parsed.ok) return res.status(400).json({ error: parsed.error });
        newShares = parsed.shares;
      } else if (data.amountPaise !== undefined) {
        newShares = splitEqually(amountPaise, [...memberIds]);
      }
    } else if (shares !== undefined) {
      return res.status(400).json({ error: "Personal expenses cannot be split" });
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (newShares) {
        await tx.expenseShare.deleteMany({ where: { expenseId: id } });
        await tx.expenseShare.createMany({
          data: newShares.map((s) => ({ ...s, expenseId: id })),
        });
      }
      return tx.expense.update({ where: { id }, data, include: expenseInclude });
    });

    return res.json(updated);
  } catch (err) {
    console.error("Edit expense error:", err);
    return res.status(500).json({ error: "Something went wrong while saving the expense" });
  }
});

// Net balance per user in a group (id = groupId)
router.get("/:id/balance", authMiddleware, async (req: AuthRequest, res) => {
  const { id } = req.params;

  try {
    if (!(await isGroupMember(prisma, id, req.user!.userId))) {
      return res.status(404).json({ error: "Group not found" });
    }

    const shares = await prisma.expenseShare.findMany({
      where: { expense: { groupId: id } },
      include: { expense: { select: { paidById: true } } },
    });

    const paise: Record<string, number> = {};
    for (const share of shares) {
      paise[share.userId] = (paise[share.userId] || 0) - share.amountPaise;
      paise[share.expense.paidById] =
        (paise[share.expense.paidById] || 0) + share.amountPaise;
    }

    const balances: Record<string, number> = {};
    for (const [userId, p] of Object.entries(paise)) balances[userId] = fromPaise(p);

    res.json(balances);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to calculate balances" });
  }
});

// Delete expense: the payer, or whoever entered it, may delete it
router.delete("/:id", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    const expense = await prisma.expense.findUnique({ where: { id } });

    if (!expense) {
      return res.status(404).json({ error: "Expense not found" });
    }

    if (expense.paidById !== userId && expense.createdById !== userId) {
      return res.status(403).json({
        error:
          "Unauthorized: only the payer or the person who added it can delete this",
      });
    }

    await prisma.$transaction([
      prisma.expenseShare.deleteMany({ where: { expenseId: id } }),
      prisma.expense.delete({ where: { id } }),
    ]);

    return res.json({ message: "Expense deleted successfully" });
  } catch (err) {
    console.error("Error deleting expense:", err);
    return res
      .status(500)
      .json({ error: "Something went wrong while deleting expense" });
  }
});

export default router;
