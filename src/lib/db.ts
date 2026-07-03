import Dexie, { type EntityTable } from "dexie";

import { supportedThemes, type AppSetting, type AppTheme, type Category, type DefaultCategoryId, type Expense, type PlannedExpense, type RecurringExpense } from "../types";
import { supportedLanguages, type SupportedLanguage } from "../i18n";
import { defaultCategoryIds, hasDuplicateActiveCategoryLabel, predefinedCategories } from "./categories";
import { currentMonthKey, isValidIsoDate, isValidMonthKey } from "./date";

export const BACKUP_APP_ID = "family-expenses-app";
export const DATABASE_NAME = "family-expenses";
export const CURRENT_SCHEMA_VERSION = 5;

export type BackupFile = {
  appId: typeof BACKUP_APP_ID;
  databaseName: typeof DATABASE_NAME;
  schemaVersion: typeof CURRENT_SCHEMA_VERSION;
  exportedAt: string;
  data: {
    expenses: Expense[];
    recurringExpenses: RecurringExpense[];
    plannedExpenses: PlannedExpense[];
    categories: Category[];
    settings: AppSetting[];
  };
};

class FamilyExpensesDatabase extends Dexie {
  expenses!: EntityTable<Expense, "id">;
  recurringExpenses!: EntityTable<RecurringExpense, "id">;
  plannedExpenses!: EntityTable<PlannedExpense, "id">;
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

    this.version(4).stores({
      expenses: "id, date, categoryId, recurringExpenseId, recurringExpenseMonth, createdAt",
      recurringExpenses: "id, categoryId, recurrence, month, createdAt",
      categories: "id, label, isHidden",
      settings: "key",
    });

    this.version(5).stores({
      expenses: "id, date, categoryId, recurringExpenseId, recurringExpenseMonth, createdAt",
      recurringExpenses: "id, categoryId, recurrence, month, createdAt",
      plannedExpenses: "id, plannedMonth, categoryId, createdAt",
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

const isoTimestampPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

function isValidTimestamp(value: string) {
  if (!isoTimestampPattern.test(value)) {
    return false;
  }

  const parsed = new Date(value);

  return !Number.isNaN(parsed.getTime()) && parsed.toISOString() === value;
}

function isDefaultCategoryId(value: unknown) {
  return typeof value === "string" && defaultCategoryIds.includes(value as DefaultCategoryId);
}

function isExpense(value: unknown): value is Expense {
  const hasRecurringMetadata =
    isRecord(value) &&
    (value.isRecurringExpense !== undefined ||
      value.recurringExpenseId !== undefined ||
      value.recurringExpenseMonth !== undefined);

  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.amountCents === "number" &&
    Number.isFinite(value.amountCents) &&
    Number.isInteger(value.amountCents) &&
    value.amountCents !== 0 &&
    typeof value.categoryId === "string" &&
    typeof value.date === "string" &&
    isValidIsoDate(value.date) &&
    typeof value.note === "string" &&
    (!hasRecurringMetadata ||
      (value.isRecurringExpense === true &&
        typeof value.recurringExpenseId === "string" &&
        isValidMonthKey(value.recurringExpenseMonth as string))) &&
    typeof value.createdAt === "string" &&
    isValidTimestamp(value.createdAt) &&
    (!Object.prototype.hasOwnProperty.call(value, "updatedAt") ||
      (typeof value.updatedAt === "string" && isValidTimestamp(value.updatedAt)))
  );
}

function isRecurringExpense(value: unknown): value is RecurringExpense {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.amountCents === "number" &&
    Number.isFinite(value.amountCents) &&
    Number.isInteger(value.amountCents) &&
    value.amountCents !== 0 &&
    typeof value.categoryId === "string" &&
    typeof value.note === "string" &&
    (value.recurrence === "monthly" || value.recurrence === "yearly") &&
    (value.recurrence === "monthly" ||
      (typeof value.month === "number" &&
        Number.isInteger(value.month) &&
        value.month >= 1 &&
        value.month <= 12)) &&
    typeof value.createdAt === "string" &&
    isValidTimestamp(value.createdAt) &&
    typeof value.updatedAt === "string" &&
    isValidTimestamp(value.updatedAt)
  );
}

function isPlannedExpense(value: unknown): value is PlannedExpense {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.amountCents === "number" &&
    Number.isFinite(value.amountCents) &&
    Number.isInteger(value.amountCents) &&
    value.amountCents !== 0 &&
    typeof value.categoryId === "string" &&
    typeof value.plannedMonth === "string" &&
    isValidMonthKey(value.plannedMonth) &&
    typeof value.note === "string" &&
    typeof value.createdAt === "string" &&
    isValidTimestamp(value.createdAt) &&
    (!Object.prototype.hasOwnProperty.call(value, "updatedAt") ||
      (typeof value.updatedAt === "string" && isValidTimestamp(value.updatedAt)))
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
    typeof value.value === "string" &&
    ((value.key === "language" && supportedLanguages.includes(value.value as SupportedLanguage)) ||
      (value.key === "lastBackupDownloadedAt" && isValidTimestamp(value.value)) ||
      (value.key === "theme" && supportedThemes.includes(value.value as AppTheme)))
  ) || (
    isRecord(value) &&
    value.key === "monthlyBudgetCents" &&
    typeof value.value === "number" &&
    Number.isFinite(value.value) &&
    Number.isInteger(value.value) &&
    value.value > 0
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
    !isValidTimestamp(value.exportedAt) ||
    !Array.isArray(value.data.expenses) ||
    !Array.isArray(value.data.recurringExpenses) ||
    !Array.isArray(value.data.plannedExpenses) ||
    !Array.isArray(value.data.categories) ||
    !Array.isArray(value.data.settings)
  ) {
    throw new Error("INVALID_BACKUP_FILE");
  }

  if (
    !value.data.expenses.every(isExpense) ||
    !value.data.recurringExpenses.every(isRecurringExpense) ||
    !value.data.plannedExpenses.every(isPlannedExpense) ||
    !value.data.categories.every(isCategory) ||
    !value.data.settings.every(isAppSetting)
  ) {
    throw new Error("INVALID_BACKUP_FILE");
  }

  const categories = value.data.categories;
  const categoryIds = new Set(categories.map((category) => category.id));

  if (
    new Set(value.data.expenses.map((expense) => expense.id)).size !== value.data.expenses.length ||
    new Set(value.data.recurringExpenses.map((expense) => expense.id)).size !== value.data.recurringExpenses.length ||
    new Set(value.data.plannedExpenses.map((expense) => expense.id)).size !== value.data.plannedExpenses.length ||
    new Set(categories.map((category) => category.id)).size !== categories.length ||
    new Set(value.data.settings.map((setting) => setting.key)).size !== value.data.settings.length ||
    value.data.expenses.some((expense) => !categoryIds.has(expense.categoryId)) ||
    value.data.recurringExpenses.some((expense) => !categoryIds.has(expense.categoryId)) ||
    value.data.plannedExpenses.some((expense) => !categoryIds.has(expense.categoryId)) ||
    (categories.length > 0 && categories.every((category) => category.isHidden)) ||
    categories.some((category) => hasDuplicateActiveCategoryLabel(category.label, categories, category.id))
  ) {
    throw new Error("INVALID_BACKUP_FILE");
  }

  return value as BackupFile;
}

export async function createBackupFile(): Promise<BackupFile> {
  const [expenses, recurringExpenses, plannedExpenses, categories, settings] = await Promise.all([
    db.expenses.toArray(),
    db.recurringExpenses.toArray(),
    db.plannedExpenses.toArray(),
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
      recurringExpenses,
      plannedExpenses,
      categories,
      settings,
    },
  };
}

export async function restoreBackupFile(backup: BackupFile) {
  await db.transaction("rw", db.expenses, db.recurringExpenses, db.plannedExpenses, db.categories, db.settings, async () => {
    await Promise.all([
      db.expenses.clear(),
      db.recurringExpenses.clear(),
      db.plannedExpenses.clear(),
      db.categories.clear(),
      db.settings.clear(),
    ]);
    await Promise.all([
      backup.data.expenses.length ? db.expenses.bulkAdd(backup.data.expenses) : Promise.resolve(),
      backup.data.recurringExpenses.length
        ? db.recurringExpenses.bulkAdd(backup.data.recurringExpenses)
        : Promise.resolve(),
      backup.data.plannedExpenses.length
        ? db.plannedExpenses.bulkAdd(backup.data.plannedExpenses)
        : Promise.resolve(),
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

  return setting?.key === "language" ? setting.value : undefined;
}

export async function saveLanguageSetting(language: SupportedLanguage) {
  await db.settings.put({ key: "language", value: language });
}

export async function getThemeSetting() {
  const setting = await db.settings.get("theme");

  return setting?.key === "theme" ? setting.value : undefined;
}

export async function saveThemeSetting(theme: AppTheme) {
  await db.settings.put({ key: "theme", value: theme });
}

export async function getLastBackupDownloadedAt() {
  const setting = await db.settings.get("lastBackupDownloadedAt");

  return setting?.key === "lastBackupDownloadedAt" && isValidTimestamp(setting.value)
    ? setting.value
    : undefined;
}

export async function saveLastBackupDownloadedAt(timestamp: string) {
  if (!isValidTimestamp(timestamp)) {
    throw new Error("INVALID_BACKUP_TIMESTAMP");
  }

  await db.settings.put({ key: "lastBackupDownloadedAt", value: timestamp });
}

export async function deleteLastBackupDownloadedAt() {
  await db.settings.delete("lastBackupDownloadedAt");
}

export async function getMonthlyBudgetCents() {
  const setting = await db.settings.get("monthlyBudgetCents");

  return setting?.key === "monthlyBudgetCents" &&
    Number.isInteger(setting.value) &&
    setting.value > 0
    ? setting.value
    : undefined;
}

export async function saveMonthlyBudgetCents(amountCents: number) {
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    throw new Error("INVALID_MONTHLY_BUDGET");
  }

  await db.settings.put({ key: "monthlyBudgetCents", value: amountCents });
}

export async function deleteMonthlyBudgetCents() {
  await db.settings.delete("monthlyBudgetCents");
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

export async function listRecurringExpenses() {
  await ensureDefaultCategories();
  const recurringExpenses = await db.recurringExpenses.toArray();

  return recurringExpenses.sort((left, right) => {
    const createdAtComparison = left.createdAt.localeCompare(right.createdAt);

    if (createdAtComparison !== 0) {
      return createdAtComparison;
    }

    return left.id.localeCompare(right.id);
  });
}

export async function createRecurringExpense(expense: RecurringExpense) {
  await ensureDefaultCategories();
  await db.recurringExpenses.add(expense);
}

export async function updateRecurringExpense(expense: RecurringExpense) {
  await ensureDefaultCategories();
  await db.recurringExpenses.put(expense);
}

export async function deleteRecurringExpense(id: string) {
  await ensureDefaultCategories();
  await db.recurringExpenses.delete(id);
}

export async function createPlannedExpense(expense: PlannedExpense) {
  await ensureDefaultCategories();
  await db.plannedExpenses.add(expense);
}

export async function getPlannedExpense(id: string) {
  await ensureDefaultCategories();
  return db.plannedExpenses.get(id);
}

export async function updatePlannedExpense(expense: PlannedExpense) {
  await ensureDefaultCategories();
  await db.plannedExpenses.put(expense);
}

export async function deletePlannedExpense(id: string) {
  await ensureDefaultCategories();
  await db.plannedExpenses.delete(id);
}

export async function listPlannedExpensesForMonth(plannedMonth: string) {
  await ensureDefaultCategories();

  const plannedExpenses = await db.plannedExpenses
    .where("plannedMonth")
    .equals(plannedMonth)
    .toArray();

  return plannedExpenses.sort((left, right) => {
    const createdAtComparison = left.createdAt.localeCompare(right.createdAt);

    if (createdAtComparison !== 0) {
      return createdAtComparison;
    }

    return left.id.localeCompare(right.id);
  });
}

export async function createExpenseFromRecurringExpense(
  recurringExpense: RecurringExpense,
  expense: Expense
) {
  await ensureDefaultCategories();

  if (
    expense.isRecurringExpense !== true ||
    expense.recurringExpenseId !== recurringExpense.id ||
    !expense.recurringExpenseMonth
  ) {
    throw new Error("INVALID_RECURRING_EXPENSE_CONVERSION");
  }

  await db.transaction("rw", db.expenses, async () => {
    const existingExpense = await db.expenses
      .where("recurringExpenseId")
      .equals(recurringExpense.id)
      .filter(
        (item) =>
          item.isRecurringExpense === true &&
          item.recurringExpenseMonth === expense.recurringExpenseMonth
      )
      .first();

    if (existingExpense) {
      throw new Error("RECURRING_EXPENSE_ALREADY_ADDED");
    }

    await db.expenses.add(expense);
  });
}

export async function createExpenseFromPlannedExpense(
  plannedExpense: PlannedExpense,
  expense: Expense
) {
  await ensureDefaultCategories();

  await db.transaction("rw", db.expenses, db.plannedExpenses, async () => {
    const existingPlannedExpense = await db.plannedExpenses.get(plannedExpense.id);

    if (!existingPlannedExpense) {
      throw new Error("PLANNED_EXPENSE_NOT_FOUND");
    }

    if (
      existingPlannedExpense.plannedMonth !== currentMonthKey() ||
      !isValidIsoDate(expense.date) ||
      expense.date.slice(0, 7) !== existingPlannedExpense.plannedMonth ||
      expense.amountCents !== existingPlannedExpense.amountCents ||
      expense.categoryId !== existingPlannedExpense.categoryId ||
      expense.note !== existingPlannedExpense.note ||
      expense.updatedAt !== undefined
    ) {
      throw new Error("INVALID_PLANNED_EXPENSE_CONVERSION");
    }

    await db.expenses.add(expense);
    await db.plannedExpenses.delete(plannedExpense.id);
  });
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
