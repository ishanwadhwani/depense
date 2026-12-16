import { Router } from "express";
import { authMiddleware, AuthRequest } from "../middleware/authMiddleware";
import { prisma } from "../lib/prisma";
import { rateLimit, isGroupMember } from "../lib/security";
import { MAX_GROUP_MEMBERS } from "../lib/groups";
import { INVITE_EXPIRED, INVITE_NOT_FOUND, isExpired, looksLikeToken } from "../lib/invites";

const router = Router();

// Looking at links needs no login, so it is limited per visitor IP.
const previewLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 60 });
// Joining is limited per account.
const joinLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 30,
  key: (req) => (req as AuthRequest).user?.userId ?? null,
});

async function findInvite(token: unknown) {
  if (!looksLikeToken(token)) return null;
  return prisma.groupInvite.findUnique({
    where: { token },
    include: { group: { select: { id: true, name: true, _count: { select: { members: true } } } } },
  });
}

/**
 * What someone sees before joining: the group name and how many people are
 * in it. Nothing about money or member names until they are in the group.
 */
router.get("/:token", previewLimiter, async (req, res) => {
  try {
    const invite = await findInvite(req.params.token);
    if (!invite) return res.status(404).json({ error: INVITE_NOT_FOUND });
    if (isExpired(invite)) return res.status(410).json({ error: INVITE_EXPIRED });

    return res.json({
      group: { name: invite.group.name, memberCount: invite.group._count.members },
      expiresAt: invite.expiresAt,
      full: invite.group._count.members >= MAX_GROUP_MEMBERS,
    });
  } catch (err) {
    console.error("GET invite error:", err);
    return res.status(500).json({ error: "Something went wrong" });
  }
});

/** Join the group behind a link. Joining twice is fine: it just says so. */
router.post("/:token/join", authMiddleware, joinLimiter, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.userId;
    const invite = await findInvite(req.params.token);
    if (!invite) return res.status(404).json({ error: INVITE_NOT_FOUND });
    if (isExpired(invite)) return res.status(410).json({ error: INVITE_EXPIRED });

    const groupId = invite.group.id;
    if (await isGroupMember(prisma, groupId, userId)) {
      return res.json({ groupId, joined: false });
    }
    if (invite.group._count.members >= MAX_GROUP_MEMBERS) {
      return res.status(409).json({
        error: `This group is full. A group can have at most ${MAX_GROUP_MEMBERS} people.`,
      });
    }

    await prisma.groupMember.create({ data: { groupId, userId } });
    return res.status(201).json({ groupId, joined: true });
  } catch (err) {
    console.error("POST join invite error:", err);
    return res.status(500).json({ error: "Something went wrong" });
  }
});

export default router;
