import { describe, it, expect } from "vitest";
import { inviteExpiryLabel, inviteMessage, inviteUrl, isJoinPath, joinPath, whatsappHref } from "@/utils/invites";
import { safeNext } from "@/components/ProtectedRoute";

describe("invite helpers", () => {
  it("builds the join link from the current site", () => {
    expect(inviteUrl("abc_DEF-123", "https://depense.example/")).toBe("https://depense.example/join/abc_DEF-123");
  });

  it("writes a WhatsApp message with the group name and link", () => {
    const url = "https://depense.example/join/tok";
    expect(inviteMessage("Goa trip", url)).toContain('"Goa trip"');
    const href = whatsappHref("Goa trip", url);
    expect(href.startsWith("https://wa.me/?text=")).toBe(true);
    expect(decodeURIComponent(href.split("text=")[1])).toContain(url);
  });

  it("says until when a link works", () => {
    const now = new Date("2026-12-15T10:00:00Z");
    expect(inviteExpiryLabel("2026-12-22T10:00:00Z", now)).toBe("Works until 22 December");
    expect(inviteExpiryLabel("2027-01-03T10:00:00Z", now)).toBe("Works until 3 January 2027");
  });

  it("sends people back to the invite after logging in", () => {
    const path = joinPath("tok123");
    expect(isJoinPath(path)).toBe(true);
    expect(safeNext(path)).toBe("/join/tok123");
    expect(isJoinPath("/groups")).toBe(false);
  });
});
