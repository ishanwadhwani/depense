import { Router } from "express";
import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";
import {
  authMiddleware,
  AuthRequest,
  issueAuthCookie,
  clearAuthCookie,
} from "../middleware/authMiddleware";
import { rateLimit, isNonEmptyText } from "../lib/security";
import { prisma } from "../lib/prisma";
import { groupNetBalances, removeMemberFromGroup, formatRupees } from "../lib/groups";

const router = Router();

const FIFTEEN_MIN = 15 * 60 * 1000;
// Brute-force protection: per IP, and per target email (can't be dodged by
// rotating IPs).
const authIpLimiter = rateLimit({ windowMs: FIFTEEN_MIN, max: 10 });
const loginEmailLimiter = rateLimit({
  windowMs: FIFTEEN_MIN,
  max: 10,
  key: (req) =>
    typeof req.body?.email === "string"
      ? "email:" + req.body.email.trim().toLowerCase()
      : null,
});

const normalizeEmail = (e: string) => e.trim().toLowerCase();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const publicUser = (u: { id: string; name: string; email: string }) => ({
  id: u.id,
  name: u.name,
  email: u.email,
});

// Used when the email is unknown so the response takes as long as a real
// password check (otherwise timing reveals which emails are registered).
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

router.post("/signup", authIpLimiter, async (req, res) => {
  const { name, email, password } = req.body ?? {};

  if (!name || !email || !password) {
    return res.status(400).json({ error: "Please fill in your name, email and password" });
  }
  if (
    !isNonEmptyText(name, 100) ||
    typeof email !== "string" ||
    typeof password !== "string"
  ) {
    return res.status(400).json({ error: "Please check your name, email and password" });
  }
  const cleanEmail = normalizeEmail(email);
  if (!EMAIL_RE.test(cleanEmail) || cleanEmail.length > 254) {
    return res.status(400).json({ error: "Please enter a valid email address" });
  }
  if (password.length < 8 || password.length > 128) {
    return res
      .status(400)
      .json({ error: "Password must be 8 to 128 characters" });
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: cleanEmail },
  });
  if (existingUser) {
    return res.status(400).json({ error: "An account with this email already exists" });
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: { name: name.trim(), email: cleanEmail, password: hashedPassword },
  });

  issueAuthCookie(res, user);
  res.status(201).json({ user: publicUser(user) });
});

router.post("/login", authIpLimiter, loginEmailLimiter, async (req, res) => {
  const { email, password } = req.body ?? {};

  if (!email || !password) {
    return res.status(400).json({ error: "Please enter your email and password" });
  }
  if (typeof email !== "string" || typeof password !== "string") {
    return res.status(400).json({ error: "Email or password is not correct" });
  }

  const user = await prisma.user.findUnique({
    where: { email: normalizeEmail(email) },
  });
  const isPasswordValid = await bcrypt.compare(
    password,
    user?.password ?? DUMMY_HASH
  );
  if (!user || user.deletedAt || !isPasswordValid) {
    return res.status(400).json({ error: "Email or password is not correct" });
  }

  issueAuthCookie(res, user);
  res.json({ message: "Login successful", user: publicUser(user) });
});

router.post("/logout", (req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

router.get("/me", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      select: { id: true, name: true, email: true },
    });
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json({ user });
  } catch (err) {
    console.error("GET /auth/me", err);
    res.status(500).json({ error: "Something went wrong" });
  }
});

router.patch("/profile", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.userId;
    const { name, email } = (req.body ?? {}) as { name?: string; email?: string };

    if (!name && !email) {
      return res.status(400).json({ error: "Nothing to update" });
    }
    if (name !== undefined && !isNonEmptyText(name, 100)) {
      return res.status(400).json({ error: "Name must be 1 to 100 characters" });
    }

    // if (email) {
    //   const existing = await prisma.user.findUnique({ where: { email } });
    //   if (existing && existing.id !== userId) {
    //     return res.status(409).json({ error: "An account with this email already exists" });
    //   }
    // }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(name ? { name: name.trim() } : {}),
        // ...(email ? { email } : {}),
      },
      select: {
        id: true,
        name: true,
        // email: true,
      },
    });

    return res.json({ user: updated });
  } catch (err) {
    console.error("PATCH /auth/profile error:", err);
    return res.status(500).json({ error: "Failed to update profile" });
  }
});

router.patch("/password", authMiddleware, authIpLimiter, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.userId;
    const { currentPassword, newPassword } = (req.body ?? {}) as {
      currentPassword?: string;
      newPassword?: string;
    };

    if (
      typeof currentPassword !== "string" ||
      !currentPassword ||
      !newPassword
    ) {
      return res
        .status(400)
        .json({ error: "Please enter your current and new password" });
    }

    if (
      typeof newPassword !== "string" ||
      newPassword.length < 8 ||
      newPassword.length > 128
    ) {
      return res
        .status(400)
        .json({
          error: "New password must be 8 to 128 characters",
        });
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return res.status(404).json({ error: "User not found" });

    const match = await bcrypt.compare(currentPassword, user.password);
    if (!match) {
      return res.status(403).json({ error: "Your current password is not correct" });
    }

    const hashed = await bcrypt.hash(newPassword, 10);
    // Bumping tokenVersion logs out every other device/session...
    const updated = await prisma.user.update({
      where: { id: userId },
      data: { password: hashed, tokenVersion: { increment: 1 } },
      select: { id: true, tokenVersion: true },
    });
    // ...while this browser gets a fresh cookie and stays logged in.
    issueAuthCookie(res, updated);

    return res.json({ ok: true, message: "Password changed successfully" });
  } catch (err) {
    console.error("PATCH /auth/password error:", err);
    return res.status(500).json({ error: "Failed to change password" });
  }
});

/**
 * Delete my account. Needs the current password, and the user must be settled
 * in every group. The row is anonymised (not erased) so the other members'
 * group history stays correct; personal expenses are deleted.
 */
router.delete("/account", authMiddleware, authIpLimiter, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.userId;
    const { password } = (req.body ?? {}) as { password?: unknown };

    if (typeof password !== "string" || !password) {
      return res.status(400).json({ error: "Please enter your password to confirm" });
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.deletedAt) return res.status(404).json({ error: "User not found" });

    if (!(await bcrypt.compare(password, user.password))) {
      return res.status(403).json({ error: "That password is not correct" });
    }

    const memberships = await prisma.groupMember.findMany({
      where: { userId },
      include: { group: { select: { id: true, name: true } } },
    });

    const unsettled: { groupId: string; name: string; balance: number }[] = [];
    for (const m of memberships) {
      const bal = (await groupNetBalances(prisma, m.groupId))[userId] || 0;
      if (bal !== 0) unsettled.push({ groupId: m.group.id, name: m.group.name, balance: bal / 100 });
    }
    if (unsettled.length) {
      const list = unsettled
        .map((g) => `${g.name} (${g.balance < 0 ? "you owe" : "you are owed"} ${formatRupees(g.balance * 100)})`)
        .join(", ");
      return res.status(409).json({
        error: `Please settle up first in: ${list}.`,
        groups: unsettled,
      });
    }

    for (const m of memberships) await removeMemberFromGroup(prisma, m.groupId, userId);

    const personal = await prisma.expense.findMany({
      where: { paidById: userId, groupId: null },
      select: { id: true },
    });
    const ids = personal.map((e) => e.id);
    await prisma.$transaction([
      prisma.expenseShare.deleteMany({ where: { expenseId: { in: ids } } }),
      prisma.expense.deleteMany({ where: { id: { in: ids } } }),
      prisma.user.update({
        where: { id: userId },
        data: {
          name: "Deleted user",
          email: `deleted-${userId}@deleted.invalid`,
          password: await bcrypt.hash(randomBytes(32).toString("hex"), 10),
          tokenVersion: { increment: 1 },
          deletedAt: new Date(),
        },
      }),
    ]);

    clearAuthCookie(res);
    return res.json({ ok: true });
  } catch (err) {
    console.error("DELETE /auth/account error:", err);
    return res.status(500).json({ error: "Failed to delete account" });
  }
});

export default router;
