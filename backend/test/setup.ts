import { beforeEach, afterAll } from "vitest";
import { assertTestDatabase } from "./guard";

assertTestDatabase();

// Imported after the guard so nothing connects to a real database.
const { prisma } = await import("../src/lib/prisma");

beforeEach(async () => {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "GroupInvite", "ExpenseShare", "Expense", "GroupMember", "Group", "User" CASCADE'
  );
});

afterAll(async () => {
  await prisma.$disconnect();
});
