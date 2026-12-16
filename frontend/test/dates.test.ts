import { describe, expect, it } from "vitest";
import { dayLabel, groupByDay, timeAgo } from "@/utils/dates";

const now = new Date(2026, 11, 13, 15, 0); // 13 Dec 2026, 3 pm local

describe("dayLabel", () => {
  it("uses Today and Yesterday, then dates", () => {
    expect(dayLabel(new Date(2026, 11, 13, 9), now)).toBe("Today");
    expect(dayLabel(new Date(2026, 11, 12, 23), now)).toBe("Yesterday");
    expect(dayLabel(new Date(2026, 11, 7), now)).toMatch(/7 Dec/);
    expect(dayLabel(new Date(2025, 0, 2), now)).toMatch(/2025/);
    expect(dayLabel("not a date", now)).toBe("Unknown date");
  });
});

describe("timeAgo", () => {
  it("reads naturally", () => {
    expect(timeAgo(new Date(now.getTime() - 10_000), now)).toBe("just now");
    expect(timeAgo(new Date(now.getTime() - 3 * 24 * 3600_000), now)).toBe("3 days ago");
    expect(timeAgo(new Date(now.getTime() - 24 * 3600_000), now)).toBe("yesterday");
  });
});

describe("groupByDay", () => {
  it("puts newest days first and keeps each day together", () => {
    const items = [
      { id: "1", createdAt: new Date(2026, 11, 12, 10).toISOString() },
      { id: "2", createdAt: new Date(2026, 11, 13, 9).toISOString() },
      { id: "3", createdAt: new Date(2026, 11, 13, 14).toISOString() },
    ];
    const days = groupByDay(items, now);
    expect(days.map((d) => d.label)).toEqual(["Today", "Yesterday"]);
    expect(days[0].items.map((i) => i.id)).toEqual(["3", "2"]);
  });
});
