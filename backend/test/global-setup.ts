import { execSync } from "child_process";
import { assertTestDatabase } from "./guard";

/** Runs once before all test files: bring the test database up to date. */
export default function setup() {
  assertTestDatabase();
  execSync("node node_modules/prisma/build/index.js migrate deploy", {
    stdio: "pipe",
    env: process.env,
  });
}
