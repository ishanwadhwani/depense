import { Router } from "express";
import { authMiddleware, AuthRequest } from "../middleware/authMiddleware";
import { prisma } from "../lib/prisma";
import { rateLimit } from "../lib/security";

const router = Router();

// Email lookup (for adding group members) is limited per user, so nobody can
// mass-check which emails are registered.
const lookupLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 30,
  key: (req) => (req as AuthRequest).user?.userId ?? null,
});

router.get("/", authMiddleware, lookupLimiter, async (req, res) => {
    try { 
        const qEmail = req.query.email;

        if (!qEmail || typeof qEmail !== "string") {
            return res.status(400).json({ error: "Please enter an email address" })
        }

        const user = await prisma.user.findFirst({
            where: { email: qEmail.trim().toLowerCase(), deletedAt: null },
            select: { id: true, name: true, email: true },
        });

        if (!user) {
            return res.status(404).json({
                error: "No Depense account uses this email. Ask them to sign up first, then add them.",
            });
        }

        res.json(user);
    } catch (err) {
        console.error("GET /users error:", err);
        res.status(500).json({ error: "Failed to search user" });
    }
});

export default router;