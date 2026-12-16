import { describe, it, expect } from "vitest";
import { newAgent, signup, makeGroup } from "./helpers";

const { prisma } = await import("../src/lib/prisma");

describe("group invite links", () => {
  it("only members can make, see or turn off the link", async () => {
    const owner = await signup("Owner");
    const stranger = await signup("Stranger");
    const groupId = await makeGroup(owner, [], "Goa trip");

    expect((await owner.get(`/groups/${groupId}/invite`)).body.invite).toBeNull();

    const made = await owner.post(`/groups/${groupId}/invite`);
    expect(made.status).toBe(201);
    expect(made.body.invite.token).toMatch(/^[A-Za-z0-9_-]{24}$/);
    const days = (new Date(made.body.invite.expiresAt).getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(6.9);
    expect(days).toBeLessThanOrEqual(7);

    expect((await owner.get(`/groups/${groupId}/invite`)).body.invite.token).toBe(made.body.invite.token);

    expect((await stranger.get(`/groups/${groupId}/invite`)).status).toBe(404);
    expect((await stranger.post(`/groups/${groupId}/invite`)).status).toBe(404);
    expect((await stranger.delete(`/groups/${groupId}/invite`)).status).toBe(404);
  });

  it("shows only the group name and size before joining, with no login", async () => {
    const owner = await signup("Owner");
    const friend = await signup("Friend");
    const groupId = await makeGroup(owner, [friend], "Goa trip");
    const { token } = (await owner.post(`/groups/${groupId}/invite`)).body.invite;

    const preview = await newAgent().get(`/invites/${token}`);
    expect(preview.status).toBe(200);
    expect(preview.body.group).toEqual({ name: "Goa trip", memberCount: 2 });
    expect(preview.body.full).toBe(false);
    const raw = JSON.stringify(preview.body);
    expect(raw).not.toContain(friend.user.email);
    expect(raw).not.toContain(groupId);
  });

  it("joining adds you once, and a second visit just opens the group", async () => {
    const owner = await signup("Owner");
    const groupId = await makeGroup(owner);
    const { token } = (await owner.post(`/groups/${groupId}/invite`)).body.invite;

    const guest = await signup("Guest");
    const first = await guest.post(`/invites/${token}/join`);
    expect(first.status).toBe(201);
    expect(first.body).toEqual({ groupId, joined: true });

    const again = await guest.post(`/invites/${token}/join`);
    expect(again.status).toBe(200);
    expect(again.body).toEqual({ groupId, joined: false });

    expect(await prisma.groupMember.count({ where: { groupId, userId: guest.user.id } })).toBe(1);
    expect((await guest.get(`/groups/${groupId}`)).status).toBe(200);
  });

  it("joining needs a login", async () => {
    const owner = await signup("Owner");
    const groupId = await makeGroup(owner);
    const { token } = (await owner.post(`/groups/${groupId}/invite`)).body.invite;
    expect((await newAgent().post(`/invites/${token}/join`)).status).toBe(401);
  });

  it("a new link replaces the old one, and turning it off stops it", async () => {
    const owner = await signup("Owner");
    const groupId = await makeGroup(owner);
    const old = (await owner.post(`/groups/${groupId}/invite`)).body.invite.token;
    const fresh = (await owner.post(`/groups/${groupId}/invite`)).body.invite.token;
    expect(fresh).not.toBe(old);

    const guest = await signup("Guest");
    expect((await guest.post(`/invites/${old}/join`)).status).toBe(404);
    expect((await newAgent().get(`/invites/${old}`)).status).toBe(404);

    expect((await owner.delete(`/groups/${groupId}/invite`)).status).toBe(200);
    expect((await guest.post(`/invites/${fresh}/join`)).status).toBe(404);
    expect((await owner.get(`/groups/${groupId}/invite`)).body.invite).toBeNull();
  });

  it("expired links explain themselves and cannot be used", async () => {
    const owner = await signup("Owner");
    const groupId = await makeGroup(owner);
    const { token } = (await owner.post(`/groups/${groupId}/invite`)).body.invite;
    await prisma.groupInvite.update({ where: { token }, data: { expiresAt: new Date(Date.now() - 1000) } });

    const preview = await newAgent().get(`/invites/${token}`);
    expect(preview.status).toBe(410);
    expect(preview.body.error).toMatch(/expired/);

    const guest = await signup("Guest");
    expect((await guest.post(`/invites/${token}/join`)).status).toBe(410);
    expect((await owner.get(`/groups/${groupId}/invite`)).body.invite).toBeNull();
  });

  it("a full group cannot be joined", async () => {
    const owner = await signup("Owner");
    const groupId = await makeGroup(owner);
    const { token } = (await owner.post(`/groups/${groupId}/invite`)).body.invite;

    const extras = await Promise.all(
      Array.from({ length: 49 }, (_, i) =>
        prisma.user.create({ data: { email: `filler${i}@example.test`, name: `Filler ${i}`, password: "x" } })
      )
    );
    await prisma.groupMember.createMany({ data: extras.map((u) => ({ groupId, userId: u.id })) });

    expect((await newAgent().get(`/invites/${token}`)).body.full).toBe(true);
    const guest = await signup("Guest");
    const res = await guest.post(`/invites/${token}/join`);
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/full/);
  });

  it("rejects made-up tokens without a database lookup error", async () => {
    expect((await newAgent().get("/invites/not-a-token")).status).toBe(404);
    expect((await newAgent().get(`/invites/${"a".repeat(24)}`)).status).toBe(404);
  });

  it("deleting the group removes its link", async () => {
    const owner = await signup("Owner");
    const groupId = await makeGroup(owner);
    const { token } = (await owner.post(`/groups/${groupId}/invite`)).body.invite;
    expect((await owner.delete(`/groups/${groupId}`)).status).toBe(200);
    expect(await prisma.groupInvite.count({ where: { token } })).toBe(0);
  });
});
