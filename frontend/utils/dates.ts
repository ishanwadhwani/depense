/** Date helpers for lists. All output is in the viewer's local time. */

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

const DAY_MS = 24 * 60 * 60 * 1000;

/** "Today", "Yesterday", "Mon, 7 Dec" or "7 Dec 2025" for older years. */
export function dayLabel(input: string | Date, now = new Date()) {
  const date = new Date(input);
  if (isNaN(date.getTime())) return "Unknown date";
  const diff = Math.round((startOfDay(now).getTime() - startOfDay(date).getTime()) / DAY_MS);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  if (date.getFullYear() === now.getFullYear()) {
    return date.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
  }
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

/** "7:45 pm" */
export function timeLabel(input: string | Date) {
  const date = new Date(input);
  if (isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
}

/** "just now", "5 minutes ago", "3 days ago", "2 months ago" */
export function timeAgo(input: string | Date, now = new Date()) {
  const date = new Date(input);
  const seconds = Math.round((date.getTime() - now.getTime()) / 1000);
  if (isNaN(seconds)) return "";
  if (Math.abs(seconds) < 45) return "just now";
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 365 * 24 * 3600],
    ["month", 30 * 24 * 3600],
    ["week", 7 * 24 * 3600],
    ["day", 24 * 3600],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
  }
  return "just now";
}

/** Groups items into days, newest first, keeping the order inside each day. */
export function groupByDay<T extends { createdAt: string }>(items: T[], now = new Date()) {
  const sorted = [...items].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const groups: { key: string; label: string; items: T[] }[] = [];
  for (const item of sorted) {
    const d = new Date(item.createdAt);
    const key = isNaN(d.getTime()) ? "unknown" : startOfDay(d).toISOString();
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(item);
    else groups.push({ key, label: dayLabel(item.createdAt, now), items: [item] });
  }
  return groups;
}
