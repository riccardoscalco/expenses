import "fake-indexeddb/auto";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { predefinedCategories } from "./categories";
import { createExpense, db, ensureDefaultCategories, listExpensesForMonth } from "./db";
import type { Expense } from "../types";

function expense(overrides: Partial<Expense>): Expense {
  return {
    id: "expense-id",
    amountCents: 100,
    categoryId: "groceries",
    date: "2026-06-10",
    note: "",
    createdAt: "2026-06-10T10:00:00.000Z",
    updatedAt: "2026-06-10T10:00:00.000Z",
    ...overrides,
  };
}

describe("db integration", () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
  });

  afterEach(async () => {
    await db.delete();
  });

  it("inserts predefined categories when the category store is empty", async () => {
    await ensureDefaultCategories();

    expect(await db.categories.count()).toBe(predefinedCategories.length);
  });

  it("does not duplicate categories on repeated default-category setup", async () => {
    await ensureDefaultCategories();
    await ensureDefaultCategories();

    expect(await db.categories.count()).toBe(predefinedCategories.length);
  });

  it("persists a valid expense record", async () => {
    const record = expense({ id: "one", amountCents: 1250 });

    await createExpense(record);

    await expect(db.expenses.get("one")).resolves.toEqual(record);
  });

  it("guarantees default categories exist before inserting an expense", async () => {
    await createExpense(expense({ id: "one" }));

    expect(await db.categories.count()).toBe(predefinedCategories.length);
  });

  it("returns records where date is within the inclusive/exclusive month range", async () => {
    await db.expenses.bulkPut([
      expense({ id: "before", date: "2026-05-31" }),
      expense({ id: "start", date: "2026-06-01" }),
      expense({ id: "middle", date: "2026-06-15" }),
      expense({ id: "next", date: "2026-07-01" }),
    ]);

    const results = await listExpensesForMonth("2026-06-01", "2026-07-01");

    expect(results.map((record) => record.id)).toEqual(["middle", "start"]);
  });

  it("sorts by descending date", async () => {
    await db.expenses.bulkPut([
      expense({ id: "older", date: "2026-06-01" }),
      expense({ id: "newer", date: "2026-06-20" }),
    ]);

    const results = await listExpensesForMonth("2026-06-01", "2026-07-01");

    expect(results.map((record) => record.id)).toEqual(["newer", "older"]);
  });

  it("sorts same-date records by descending createdAt", async () => {
    await db.expenses.bulkPut([
      expense({
        id: "first",
        date: "2026-06-10",
        createdAt: "2026-06-10T09:00:00.000Z",
      }),
      expense({
        id: "second",
        date: "2026-06-10",
        createdAt: "2026-06-10T10:00:00.000Z",
      }),
    ]);

    const results = await listExpensesForMonth("2026-06-01", "2026-07-01");

    expect(results.map((record) => record.id)).toEqual(["second", "first"]);
  });
});
