import { Router } from "express";
import { authMiddleware, AuthRequest } from "../middleware/authMiddleware";
import { prisma, parseAmountToPaise, fromPaise } from "../lib/prisma";
import { isNonEmptyText } from "../lib/security";

const router = Router();

//CREATE A EXPENSE
router.post("/", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const { description, amount } = req.body ?? {};

    if (!description || !amount) {
      return res.status(400).json({ error: "Please add a description and an amount" });
    }

    const amountPaise = parseAmountToPaise(amount);
    if (!isNonEmptyText(description) || amountPaise === null) {
      return res.status(400).json({ error: "Please check the description and amount" });
    }

    const expense = await prisma.expense.create({
      data: {
        description: description.trim(),
        amountPaise,
        createdById: req.user!.userId,
        paidById: req.user!.userId,
        groupId: null,
      },
    });

    res.status(201).json(expense);
  } catch (err) {
    console.error("Create expense error:", err);
    res.status(500).json({ error: "Something went wrong" });
  }
});

//GET THE LIST OF EXPENSES
router.get("/", authMiddleware, async (req: AuthRequest, res) => {
  try {
    
    const expenses = await prisma.expense.findMany({
      where: {
        paidById: req.user!.userId,
        groupId: null,
      },
      orderBy: { createdAt: "desc" },
    });

    const total = fromPaise(
      expenses.reduce((sum, e) => sum + e.amountPaise, 0)
    );

    res.json({ total, expenses });
  } catch (err) {
    console.error("Fetch personal expenses error:", err);
    res.status(500).json({ error: "Something went wrong" });
  }
});

//DELETE EXPENSE
router.delete("/:id", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;

    const expense = await prisma.expense.findUnique({ where: { id } });

    if (!expense || expense.groupId !== null || expense.paidById !== req.user!.userId) {
      return res.status(404).json({ error: "Expense not found" });
    }

    await prisma.expense.delete({ where: { id } });

    res.json({ message: "Expense deleted" });
  } catch (err) {
    console.error("Delete personal expense error:", err);
    res.status(500).json({ error: "Something went wrong" });
  }
});

export default router;