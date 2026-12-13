// src/routes/profile.ts
import { Router } from "express";
import { authMiddleware, AuthRequest } from "../middleware/authMiddleware";
import { prisma, fromPaise } from "../lib/prisma";
import { netBalancesPaise } from "../lib/settlements";

const router = Router();

router.get("/stats", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.userId;

    const groups = await prisma.group.findMany({
      where: { members: { some: { userId } } },
      include: {
        members: { select: { userId: true } },
        expenses: {
          select: {
            paidById: true,
            amountPaise: true,
            isPayment: true,
            expenseShare: { select: { userId: true, amountPaise: true } },
          },
        },
      },
    });

    const agg = await prisma.expense.aggregate({
      where: { paidById: userId },
      _sum: { amountPaise: true },
    });
    const totalPaidPaise = agg._sum.amountPaise ?? 0;

    // all maths in whole paise
    let receivablePaise = 0;
    let owesPaise = 0;
    for (const g of groups) {
      const bal = netBalancesPaise(g.members, g.expenses)[userId] || 0;
      if (bal > 0) receivablePaise += bal;
      else if (bal < 0) owesPaise += -bal;
    }

    const diff = receivablePaise - owesPaise;
    const net: { type: "owed" | "owes" | "balanced"; amount: number } =
      diff > 0
        ? { type: "owed", amount: fromPaise(diff) }
        : diff < 0
        ? { type: "owes", amount: fromPaise(-diff) }
        : { type: "balanced", amount: 0 };

    return res.json({
      groupsCount: groups.length,
      totalPaid: fromPaise(totalPaidPaise),
      totalReceivable: fromPaise(receivablePaise),
      totalOwes: fromPaise(owesPaise),
      net,
    });
  } catch (err) {
    console.error("Error in GET /profile/stats:", err);
    return res.status(500).json({ error: "Failed to compute profile stats" });
  }
});

export default router;
