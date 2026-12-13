/**
 * House style for everything people read in the app:
 *   - no em dashes
 *   - no contractions (write "do not", not "don't")
 *   - no emoji
 *   - none of the stock phrases that make text sound machine written
 *
 * Code comments are skipped; only what ships to the screen is checked.
 * If a line genuinely needs an exception, add it to ALLOW with a reason.
 */
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = join(__dirname, "..");
const DIRS = ["app", "components", "context", "utils"];

/** { file: "components/x.tsx", contains: "exact text" } */
const ALLOW: { file: string; contains: string; reason: string }[] = [];

const APOS = "(?:'|’|&apos;|&#39;|&rsquo;)";
const RULES: { name: string; re: RegExp }[] = [
  { name: "em dash", re: /—|&mdash;|\\u2014/ },
  { name: "contraction (n't)", re: new RegExp(`\\b[A-Za-z]+n${APOS}t\\b`) },
  {
    name: "contraction",
    re: new RegExp(`\\b(?:I|you|we|they|he|she|it|that|there|here|what|who|where|how|let)${APOS}(?:ll|re|ve|d|m|s)\\b`, "i"),
  },
  { name: "emoji", re: /(?![©®™])\p{Extended_Pictographic}/u },
  {
    name: "stock phrase",
    re: /\b(?:seamless(?:ly)?|effortless(?:ly)?|with ease|hassle[- ]free|supercharge|game[- ]changer|unlock(?:s|ing)? the|elevate your|delve|robust|cutting[- ]edge|revolutioni[sz]e|in today's world|look no further)\b/i,
  },
];

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(tsx?|jsx?)$/.test(name) ? [path] : [];
  });
}

/** Removes comments but keeps line numbers. */
function stripComments(source: string) {
  const blanked = source.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
  return blanked
    .split("\n")
    .map((line) => {
      if (/^\s*\/\//.test(line)) return "";
      // trailing "// comment" outside of a string
      const idx = line.search(/\s\/\/\s/);
      if (idx === -1) return line;
      const before = line.slice(0, idx);
      const quotes = (before.match(/["'`]/g) || []).length;
      return quotes % 2 === 0 ? before : line;
    })
    .join("\n");
}

function findProblems() {
  const problems: string[] = [];
  for (const dir of DIRS) {
    for (const path of files(join(ROOT, dir))) {
      const rel = relative(ROOT, path).replace(/\\/g, "/");
      const lines = stripComments(readFileSync(path, "utf8")).split("\n");
      lines.forEach((line, i) => {
        for (const rule of RULES) {
          const match = line.match(rule.re);
          if (!match) continue;
          if (ALLOW.some((a) => a.file === rel && line.includes(a.contains))) continue;
          problems.push(`${rel}:${i + 1}  ${rule.name}: "${match[0]}"  in  ${line.trim().slice(0, 120)}`);
        }
      });
    }
  }
  return problems;
}

describe("copy rules", () => {
  it("the rules catch what they should", () => {
    const hit = (s: string) => RULES.some((r) => r.re.test(s));
    expect(hit("You don't owe anything")).toBe(true);
    expect(hit("You don&apos;t owe")).toBe(true);
    expect(hit("We'll add it")).toBe(true);
    expect(hit("It's free")).toBe(true);
    expect(hit("Smart — simple")).toBe(true);
    expect(hit("Done 🎉")).toBe(true);
    expect(hit("Split bills seamlessly")).toBe(true);
    // fine: possessives, plain words
    expect(hit("everyone's balance")).toBe(false);
    expect(hit("© 2026 Depense")).toBe(false);
    expect(hit("the other members' balances")).toBe(false);
    expect(hit("You do not owe anything")).toBe(false);
  });

  it("all user-facing text follows the house style", () => {
    const problems = findProblems();
    expect(problems, `\n${problems.join("\n")}\n`).toEqual([]);
  });
});
