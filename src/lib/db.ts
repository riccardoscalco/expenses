import Dexie, { type EntityTable } from "dexie";

import type { Category, Expense } from "../types";
import { predefinedCategories } from "./categories";

class FamilyExpensesDatabase extends Dexie {
  expenses!: EntityTable<Expense, "id">;
  categories!: EntityTable<Category, "id">;

  constructor() {
    super("family-expenses");

    this.version(1).stores({
      expenses: "id, date, categoryId, createdAt",
      categories: "id, name",
    });
  }
}

export const db = new FamilyExpensesDatabase();

export async function ensureDefaultCategories() {
  const existingCount = await db.categories.count();

  if (existingCount === 0) {
    await db.categories.bulkPut(predefinedCategories);
  }
}

export async function createExpense(expense: Expense) {
  await ensureDefaultCategories();
  await db.expenses.add(expense);
}

export async function getExpense(id: string) {
  await ensureDefaultCategories();
  return db.expenses.get(id);
}

export async function updateExpense(expense: Expense) {
  await ensureDefaultCategories();
  await db.expenses.put(expense);
}

export async function deleteExpense(id: string) {
  await ensureDefaultCategories();
  await db.expenses.delete(id);
}

export async function listExpensesForMonth(startDate: string, nextMonthDate: string) {
  await ensureDefaultCategories();

  const expenses = await db.expenses
    .where("date")
    .between(startDate, nextMonthDate, true, false)
    .toArray();

  return expenses.sort((left, right) => {
    const dateComparison = right.date.localeCompare(left.date);

    if (dateComparison !== 0) {
      return dateComparison;
    }

    return right.createdAt.localeCompare(left.createdAt);
  });
}
