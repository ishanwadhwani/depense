/**
 * Tests delete everything in the database they run against. Refuse to run
 * unless DATABASE_URL clearly points at a test database.
 */
export function assertTestDatabase() {
  const url = process.env.DATABASE_URL ?? "";
  let dbName = "";
  try {
    dbName = new URL(url).pathname.slice(1);
  } catch {
    /* handled below */
  }
  if (!/test/i.test(dbName)) {
    throw new Error(
      `Refusing to run tests: DATABASE_URL must point at a database whose name contains "test" (got "${dbName || "nothing"}"). ` +
        "Create backend/.env.test (see .env.test.example)."
    );
  }
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET (32+ characters) is required for tests.");
  }
}
