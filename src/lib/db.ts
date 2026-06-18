import Dexie, { type EntityTable } from "dexie";

import type { AppSetting, Category, Expense } from "../types";
import type { SupportedLanguage } from "../i18n";
import { hasDuplicateActiveCategoryLabel, predefinedCategories } from "./categories";

class FamilyExpensesDatabase extends Dexie {
  expenses!: EntityTable<Expense, "id">;
  categories!: EntityTable<Category, "id">;
  settings!: EntityTable<AppSetting, "key">;

  constructor() {
    super("family-expenses");

    this.version(1).stores({
      expenses: "id, date, categoryId, createdAt",
      categories: "id, name",
    });

    this.version(2)
      .stores({
        expenses: "id, date, categoryId, createdAt",
        categories: "id, label, isHidden",
      })
      .upgrade(async (transaction) => {
        const categories = transaction.table("categories");
        const records = await categories.toArray();

        await Promise.all(
          records.map((record) => {
            const legacyCategory = record as Category & { name?: string };

            return categories.put({
              id: legacyCategory.id,
              label: legacyCategory.label ?? legacyCategory.name ?? "Unknown",
              isHidden: legacyCategory.isHidden ?? false,
              isExpenseGroupCollapsed: legacyCategory.isExpenseGroupCollapsed ?? false,
              createdAt: legacyCategory.createdAt,
              updatedAt: legacyCategory.updatedAt,
            });
          })
        );
      });

    this.version(3).stores({
      expenses: "id, date, categoryId, createdAt",
      categories: "id, label, isHidden",
      settings: "key",
    });
  }
}

export const db = new FamilyExpensesDatabase();

export async function ensureDefaultCategories() {
  const existingCount = await db.categories.count();

  if (existingCount === 0) {
    await db.categories.bulkAdd(predefinedCategories);
  }
}

export async function getLanguageSetting() {
  const setting = await db.settings.get("language");

  return setting?.value;
}

export async function saveLanguageSetting(language: SupportedLanguage) {
  await db.settings.put({ key: "language", value: language });
}

export async function listCategories() {
  await ensureDefaultCategories();
  const categories = await db.categories.toArray();

  return categories.sort((left, right) => left.createdAt.localeCompare(right.createdAt));
}

export async function listActiveCategories() {
  await ensureDefaultCategories();
  const categories = await listCategories();

  return categories.filter((category) => !category.isHidden);
}

export async function createCategory(category: Category) {
  await ensureDefaultCategories();
  await db.categories.add(category);
}

export async function updateCategoryLabel(categoryId: string, label: string) {
  await ensureDefaultCategories();
  const trimmedLabel = label.trim();

  await db.transaction("rw", db.categories, async () => {
    const categories = await db.categories.toArray();

    if (!trimmedLabel) {
      throw new Error("CATEGORY_LABEL_REQUIRED");
    }

    if (hasDuplicateActiveCategoryLabel(trimmedLabel, categories, categoryId)) {
      throw new Error("CATEGORY_LABEL_DUPLICATE");
    }

    const category = await db.categories.get(categoryId);

    if (!category) {
      throw new Error("CATEGORY_NOT_FOUND");
    }

    await db.categories.put({
      ...category,
      label: trimmedLabel,
      isUserRenamed: true,
      updatedAt: new Date().toISOString(),
    });
  });
}

export async function hideCategory(categoryId: string) {
  await ensureDefaultCategories();

  await db.transaction("rw", db.categories, async () => {
    const categories = await db.categories.toArray();
    const category = categories.find((item) => item.id === categoryId);

    if (!category) {
      throw new Error("CATEGORY_NOT_FOUND");
    }

    if (!category.isHidden && categories.filter((item) => !item.isHidden).length <= 1) {
      throw new Error("LAST_ACTIVE_CATEGORY");
    }

    await db.categories.put({
      ...category,
      isHidden: true,
      updatedAt: new Date().toISOString(),
    });
  });
}

export async function restoreCategory(categoryId: string) {
  await ensureDefaultCategories();

  await db.transaction("rw", db.categories, async () => {
    const categories = await db.categories.toArray();
    const category = categories.find((item) => item.id === categoryId);

    if (!category) {
      throw new Error("CATEGORY_NOT_FOUND");
    }

    if (hasDuplicateActiveCategoryLabel(category.label, categories, categoryId)) {
      throw new Error("CATEGORY_LABEL_DUPLICATE");
    }

    await db.categories.put({
      ...category,
      isHidden: false,
      updatedAt: new Date().toISOString(),
    });
  });
}

export async function updateCategoryExpenseGroupCollapsed(categoryId: string, isCollapsed: boolean) {
  await ensureDefaultCategories();

  await db.transaction("rw", db.categories, async () => {
    const category = await db.categories.get(categoryId);

    if (!category) {
      throw new Error("CATEGORY_NOT_FOUND");
    }

    await db.categories.put({
      ...category,
      isExpenseGroupCollapsed: isCollapsed,
      updatedAt: new Date().toISOString(),
    });
  });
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
