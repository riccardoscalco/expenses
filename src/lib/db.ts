import Dexie, { type EntityTable } from "dexie";

import type { AppSetting, Category, DefaultCategoryId, Expense } from "../types";
import { supportedLanguages, type SupportedLanguage } from "../i18n";
import { defaultCategoryIds, hasDuplicateActiveCategoryLabel, predefinedCategories } from "./categories";
import { isValidIsoDate } from "./date";

export const BACKUP_APP_ID = "family-expenses-app";
export const DATABASE_NAME = "family-expenses";
export const CURRENT_SCHEMA_VERSION = 3;

export type BackupFile = {
  appId: typeof BACKUP_APP_ID;
  databaseName: typeof DATABASE_NAME;
  schemaVersion: typeof CURRENT_SCHEMA_VERSION;
  exportedAt: string;
  data: {
    expenses: Expense[];
    categories: Category[];
    settings: AppSetting[];
  };
};

class FamilyExpensesDatabase extends Dexie {
  expenses!: EntityTable<Expense, "id">;
  categories!: EntityTable<Category, "id">;
  settings!: EntityTable<AppSetting, "key">;

  constructor() {
    super(DATABASE_NAME);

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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isOptionalBoolean(value: unknown) {
  return value === undefined || typeof value === "boolean";
}

function isValidTimestamp(value: string) {
  return !Number.isNaN(Date.parse(value));
}

function isDefaultCategoryId(value: unknown) {
  return typeof value === "string" && defaultCategoryIds.includes(value as DefaultCategoryId);
}

function isExpense(value: unknown): value is Expense {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.amountCents === "number" &&
    Number.isFinite(value.amountCents) &&
    Number.isInteger(value.amountCents) &&
    value.amountCents > 0 &&
    typeof value.categoryId === "string" &&
    typeof value.date === "string" &&
    isValidIsoDate(value.date) &&
    typeof value.note === "string" &&
    typeof value.createdAt === "string" &&
    isValidTimestamp(value.createdAt) &&
    typeof value.updatedAt === "string" &&
    isValidTimestamp(value.updatedAt)
  );
}

function isCategory(value: unknown): value is Category {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.label === "string" &&
    value.label.trim().length > 0 &&
    (value.defaultCategoryId === undefined || isDefaultCategoryId(value.defaultCategoryId)) &&
    isOptionalBoolean(value.isUserRenamed) &&
    typeof value.isHidden === "boolean" &&
    isOptionalBoolean(value.isExpenseGroupCollapsed) &&
    typeof value.createdAt === "string" &&
    isValidTimestamp(value.createdAt) &&
    typeof value.updatedAt === "string" &&
    isValidTimestamp(value.updatedAt)
  );
}

function isAppSetting(value: unknown): value is AppSetting {
  return (
    isRecord(value) &&
    value.key === "language" &&
    typeof value.value === "string" &&
    supportedLanguages.includes(value.value as SupportedLanguage)
  );
}

export function validateBackupFile(value: unknown): BackupFile {
  if (!isRecord(value) || !isRecord(value.data)) {
    throw new Error("INVALID_BACKUP_FILE");
  }

  if (
    value.appId !== BACKUP_APP_ID ||
    value.databaseName !== DATABASE_NAME ||
    value.schemaVersion !== CURRENT_SCHEMA_VERSION ||
    typeof value.exportedAt !== "string" ||
    !Array.isArray(value.data.expenses) ||
    !Array.isArray(value.data.categories) ||
    !Array.isArray(value.data.settings)
  ) {
    throw new Error("INVALID_BACKUP_FILE");
  }

  if (
    !value.data.expenses.every(isExpense) ||
    !value.data.categories.every(isCategory) ||
    !value.data.settings.every(isAppSetting)
  ) {
    throw new Error("INVALID_BACKUP_FILE");
  }

  const categories = value.data.categories;
  const categoryIds = new Set(categories.map((category) => category.id));

  if (
    new Set(value.data.expenses.map((expense) => expense.id)).size !== value.data.expenses.length ||
    new Set(categories.map((category) => category.id)).size !== categories.length ||
    new Set(value.data.settings.map((setting) => setting.key)).size !== value.data.settings.length ||
    value.data.expenses.some((expense) => !categoryIds.has(expense.categoryId)) ||
    (categories.length > 0 && categories.every((category) => category.isHidden)) ||
    categories.some((category) => hasDuplicateActiveCategoryLabel(category.label, categories, category.id))
  ) {
    throw new Error("INVALID_BACKUP_FILE");
  }

  return value as BackupFile;
}

export async function createBackupFile(): Promise<BackupFile> {
  const [expenses, categories, settings] = await Promise.all([
    db.expenses.toArray(),
    db.categories.toArray(),
    db.settings.toArray(),
  ]);

  return {
    appId: BACKUP_APP_ID,
    databaseName: DATABASE_NAME,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      expenses,
      categories,
      settings,
    },
  };
}

export async function restoreBackupFile(backup: BackupFile) {
  await db.transaction("rw", db.expenses, db.categories, db.settings, async () => {
    await Promise.all([db.expenses.clear(), db.categories.clear(), db.settings.clear()]);
    await Promise.all([
      backup.data.expenses.length ? db.expenses.bulkAdd(backup.data.expenses) : Promise.resolve(),
      backup.data.categories.length ? db.categories.bulkAdd(backup.data.categories) : Promise.resolve(),
      backup.data.settings.length ? db.settings.bulkAdd(backup.data.settings) : Promise.resolve(),
    ]);
  });
}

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
