/**
 * Error messages from the API are shown to people as they are, so they follow
 * the same house style as the frontend: no em dashes, no contractions, no
 * emoji. Comments are not checked.
 */
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const SRC = join(__dirname, "..", "src");
const SKIP = ["generated"];

const APOS = "(?:'|’)";
const RULES: { name: string; re: RegExp }[] = [
  { name: "em dash", re: /—/ },
  { name: "contraction (n't)", re: new RegExp(`\\b[A-Za-z]+n${APOS}t\\b`) },
  {
    name: "contraction",
    re: new RegExp(`\\b(?:I|you|we|they|he|she|it|that|there|here|what|who|let)${APOS}(?:ll|re|ve|d|m|s)\\b`, "i"),
  },
  { name: "emoji", re: /(?![©®™])\p{Extended_Pictographic}/u },
];

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (SKIP.includes(name)) return [];
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return name.endsWith(".ts") ? [path] : [];
  });
}

/** Only the contents of string literals, with their line numbers. */
function strings(source: string) {
  const noBlock = source.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
  const out: { line: number; text: string }[] = [];
  noBlock.split("\n").forEach((line, i) => {
    const code = line.replace(/^\s*\/\/.*$/, "");
    for (const m of code.matchAll(/"([^"\\]*(?:\\.[^"\\]*)*)"|`([^`\\]*(?:\\.[^`\\]*)*)`/g)) {
      out.push({ line: i + 1, text: m[1] ?? m[2] ?? "" });
    }
  });
  return out;
}

describe("API message style", () => {
  it("has no em dashes, contractions or emoji in strings", () => {
    const problems: string[] = [];
    for (const path of files(SRC)) {
      const rel = relative(SRC, path).replace(/\\/g, "/");
      for (const s of strings(readFileSync(path, "utf8"))) {
        for (const rule of RULES) {
          if (rule.re.test(s.text)) problems.push(`src/${rel}:${s.line}  ${rule.name}  in  "${s.text.slice(0, 100)}"`);
        }
      }
    }
    expect(problems, `\n${problems.join("\n")}\n`).toEqual([]);
  });
});
