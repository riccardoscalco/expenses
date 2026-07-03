import "fake-indexeddb/auto";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { predefinedCategories } from "./categories";
import { currentMonthKey, shiftMonth } from "./date";
import {
  createCategory,
  createBackupFile,
  createExpense,
  createExpenseFromPlannedExpense,
  createExpenseFromRecurringExpense,
  createPlannedExpense,
  createRecurringExpense,
  db,
  deleteExpense,
  deleteLastBackupDownloadedAt,
  deletePlannedExpense,
  deleteRecurringExpense,
  ensureDefaultCategories,
  getExpense,
  getLanguageSetting,
  getLastBackupDownloadedAt,
  getThemeSetting,
  getMonthlyBudgetCents,
  getPlannedExpense,
  hideCategory,
  listActiveCategories,
  listCategories,
  listExpensesForMonth,
  listPlannedExpensesForMonth,
  listRecurringExpenses,
  restoreCategory,
  restoreBackupFile,
  saveLastBackupDownloadedAt,
  saveLanguageSetting,
  saveMonthlyBudgetCents,
  saveThemeSetting,
  updateCategoryExpenseGroupCollapsed,
  updateCategoryLabel,
  updateExpense,
  updatePlannedExpense,
  updateRecurringExpense,
  validateBackupFile,
} from "./db";
import type { Category, Expense, PlannedExpense, RecurringExpense } from "../types";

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

function uneditedExpense(overrides: Partial<Expense>): Expense {
  const record = expense(overrides);

  delete record.updatedAt;

  return record;
}

function category(overrides: Partial<Category>): Category {
  return {
    id: "custom-category",
    label: "Custom",
    isHidden: false,
    createdAt: "2026-06-10T10:00:00.000Z",
    updatedAt: "2026-06-10T10:00:00.000Z",
    ...overrides,
  };
}

function recurringExpense(overrides: Partial<RecurringExpense>): RecurringExpense {
  return {
    id: "recurring-expense-id",
    amountCents: 100,
    categoryId: "groceries",
    note: "",
    recurrence: "monthly",
    createdAt: "2026-06-10T10:00:00.000Z",
    updatedAt: "2026-06-10T10:00:00.000Z",
    ...overrides,
  };
}

function plannedExpense(overrides: Partial<PlannedExpense>): PlannedExpense {
  return {
    id: "planned-expense-id",
    amountCents: 100,
    categoryId: "groceries",
    plannedMonth: "2026-06",
    note: "",
    createdAt: "2026-06-10T10:00:00.000Z",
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

  it("persists the selected language setting", async () => {
    await saveLanguageSetting("it");

    await expect(getLanguageSetting()).resolves.toBe("it");

    await saveLanguageSetting("en");

    await expect(getLanguageSetting()).resolves.toBe("en");
  });

  it("persists the selected theme setting", async () => {
    await saveThemeSetting("blue");

    await expect(getThemeSetting()).resolves.toBe("blue");

    await saveThemeSetting("neutral");

    await expect(getThemeSetting()).resolves.toBe("neutral");
  });

  it("persists the last backup download timestamp setting", async () => {
    await saveLastBackupDownloadedAt("2026-06-20T08:30:00.000Z");

    await expect(getLastBackupDownloadedAt()).resolves.toBe("2026-06-20T08:30:00.000Z");

    await saveLastBackupDownloadedAt("2026-06-21T10:45:00.000Z");

    await expect(getLastBackupDownloadedAt()).resolves.toBe("2026-06-21T10:45:00.000Z");

    await deleteLastBackupDownloadedAt();

    await expect(getLastBackupDownloadedAt()).resolves.toBeUndefined();
  });

  it("persists and deletes the monthly budget setting", async () => {
    await saveMonthlyBudgetCents(125000);

    await expect(getMonthlyBudgetCents()).resolves.toBe(125000);

    await saveMonthlyBudgetCents(9900);

    await expect(getMonthlyBudgetCents()).resolves.toBe(9900);

    await db.settings.delete("monthlyBudgetCents");

    await expect(getMonthlyBudgetCents()).resolves.toBeUndefined();
  });

  it("rejects invalid monthly budget setting values", async () => {
    await expect(saveMonthlyBudgetCents(0)).rejects.toThrow("INVALID_MONTHLY_BUDGET");
    await expect(saveMonthlyBudgetCents(-100)).rejects.toThrow("INVALID_MONTHLY_BUDGET");
    await expect(saveMonthlyBudgetCents(10.5)).rejects.toThrow("INVALID_MONTHLY_BUDGET");

    await db.settings.put({ key: "monthlyBudgetCents", value: 0 } as never);

    await expect(getMonthlyBudgetCents()).resolves.toBeUndefined();
  });

  it("treats an invalid last backup download timestamp setting as absent", async () => {
    await db.settings.put({ key: "lastBackupDownloadedAt", value: "not-a-date" });

    await expect(getLastBackupDownloadedAt()).resolves.toBeUndefined();
  });

  it("creates a complete schema-versioned backup file", async () => {
    await db.expenses.add(uneditedExpense({ id: "one" }));
    await createRecurringExpense(recurringExpense({ id: "rent", amountCents: 50000 }));
    await db.categories.add(category({ id: "snacks", label: "Snacks" }));
    await saveLanguageSetting("it");
    await saveLastBackupDownloadedAt("2026-06-20T08:30:00.000Z");
    await saveMonthlyBudgetCents(125000);
    await saveThemeSetting("blue");

    const backup = await createBackupFile();

    expect(backup).toMatchObject({
      appId: "family-expenses-app",
      databaseName: "family-expenses",
      schemaVersion: 5,
      data: {
        expenses: [expect.objectContaining({ id: "one" })],
        recurringExpenses: [expect.objectContaining({ id: "rent" })],
        plannedExpenses: [],
        categories: expect.arrayContaining([expect.objectContaining({ id: "snacks" })]),
        settings: expect.arrayContaining([
          { key: "language", value: "it" },
          { key: "lastBackupDownloadedAt", value: "2026-06-20T08:30:00.000Z" },
          { key: "monthlyBudgetCents", value: 125000 },
          { key: "theme", value: "blue" },
        ]),
      },
    });
    expect(new Date(backup.exportedAt).toString()).not.toBe("Invalid Date");
    expect(backup.data.expenses[0]).not.toHaveProperty("updatedAt");
  });

  it("rejects backup files that do not match the supported shape", () => {
    expect(() => validateBackupFile({})).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        appId: "family-expenses-app",
        databaseName: "family-expenses",
        schemaVersion: 2,
        exportedAt: "2026-06-21T10:00:00.000Z",
        data: {
          expenses: [],
          categories: [],
          settings: [],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        appId: "family-expenses-app",
        databaseName: "family-expenses",
        schemaVersion: 5,
        exportedAt: "not-a-date",
        data: {
          expenses: [],
          recurringExpenses: [],
          plannedExpenses: [],
          categories: [],
          settings: [],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
  });

  it("rejects backup files with malformed records", () => {
    const validBackup = {
      appId: "family-expenses-app",
      databaseName: "family-expenses",
      schemaVersion: 5,
      exportedAt: "2026-06-21T10:00:00.000Z",
      data: {
        expenses: [expense({ id: "restored-expense" })],
        recurringExpenses: [],
        plannedExpenses: [],
        categories: [category({ id: "restored-category" })],
        settings: [{ key: "language", value: "it" }],
      },
    };

    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          expenses: [{ ...validBackup.data.expenses[0], amountCents: "100" }],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          expenses: [{ ...validBackup.data.expenses[0], amountCents: 0 }],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          expenses: [{ ...validBackup.data.expenses[0], amountCents: 10.5 }],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          expenses: [{ ...validBackup.data.expenses[0], date: "2026-02-31" }],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          expenses: [{ ...validBackup.data.expenses[0], createdAt: "" }],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          expenses: [{ ...validBackup.data.expenses[0], createdAt: "2026-06-25" }],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          expenses: [{ ...validBackup.data.expenses[0], updatedAt: "" }],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          expenses: [{ ...validBackup.data.expenses[0], updatedAt: "not-a-date" }],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          expenses: [{ ...validBackup.data.expenses[0], updatedAt: "2026-06-25" }],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          expenses: [{ ...validBackup.data.expenses[0], updatedAt: "June 25, 2026" }],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          expenses: [{ ...validBackup.data.expenses[0], updatedAt: "2026-02-31T10:00:00.000Z" }],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          expenses: [{ ...validBackup.data.expenses[0], updatedAt: 123 }],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          expenses: [{ ...validBackup.data.expenses[0], updatedAt: undefined }],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          categories: [{ ...validBackup.data.categories[0], isHidden: "false" }],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          categories: [{ ...validBackup.data.categories[0], defaultCategoryId: "unsupported" }],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          settings: [{ key: "language", value: "fr" }],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          settings: [{ key: "lastBackupDownloadedAt", value: "not-a-date" }],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          settings: [{ key: "theme", value: "green" }],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          settings: [{ key: "monthlyBudgetCents", value: 0 }],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          settings: [{ key: "monthlyBudgetCents", value: "125000" }],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          recurringExpenses: [{ ...recurringExpense({ categoryId: "restored-category" }), amountCents: 0 }],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          recurringExpenses: [
            { ...recurringExpense({ categoryId: "restored-category" }), recurrence: "weekly" },
          ],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          recurringExpenses: [
            { ...recurringExpense({ categoryId: "restored-category", recurrence: "yearly" }), month: 13 },
          ],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
  });

  it("accepts backup expense records with absent or valid update timestamps", () => {
    const validBackup = {
      appId: "family-expenses-app",
      databaseName: "family-expenses",
      schemaVersion: 5,
      exportedAt: "2026-06-21T10:00:00.000Z",
      data: {
        expenses: [
          uneditedExpense({ id: "unedited-expense", categoryId: "restored-category" }),
          expense({
            id: "edited-expense",
            categoryId: "restored-category",
            updatedAt: "2026-06-22T10:00:00.000Z",
          }),
        ],
        recurringExpenses: [],
        plannedExpenses: [],
        categories: [category({ id: "restored-category" })],
        settings: [{ key: "language", value: "it" }],
      },
    };

    expect(validateBackupFile(validBackup)).toEqual(validBackup);
  });

  it("accepts backup expense records with negative amounts", () => {
    const validBackup = {
      appId: "family-expenses-app",
      databaseName: "family-expenses",
      schemaVersion: 5,
      exportedAt: "2026-06-21T10:00:00.000Z",
      data: {
        expenses: [expense({ id: "restored-refund", amountCents: -4200, categoryId: "restored-category" })],
        recurringExpenses: [
          recurringExpense({
            id: "restored-recurring-refund",
            amountCents: -1250,
            categoryId: "restored-category",
          }),
        ],
        plannedExpenses: [
          plannedExpense({
            id: "restored-planned-refund",
            amountCents: -500,
            categoryId: "restored-category",
          }),
        ],
        categories: [category({ id: "restored-category" })],
        settings: [{ key: "language", value: "it" }],
      },
    };

    expect(validateBackupFile(validBackup)).toEqual(validBackup);
  });

  it("accepts backup files with and without a monthly budget setting", () => {
    const validBackup = {
      appId: "family-expenses-app",
      databaseName: "family-expenses",
      schemaVersion: 5,
      exportedAt: "2026-06-21T10:00:00.000Z",
      data: {
        expenses: [],
        recurringExpenses: [],
        plannedExpenses: [],
        categories: [],
        settings: [{ key: "monthlyBudgetCents", value: 125000 }],
      },
    };

    expect(validateBackupFile(validBackup)).toEqual(validBackup);
    expect(validateBackupFile({
      ...validBackup,
      data: {
        ...validBackup.data,
        settings: [],
      },
    })).toEqual({
      ...validBackup,
      data: {
        ...validBackup.data,
        settings: [],
      },
    });
  });

  it("rejects backup files that would violate app data invariants", () => {
    const validBackup = {
      appId: "family-expenses-app",
      databaseName: "family-expenses",
      schemaVersion: 5,
      exportedAt: "2026-06-21T10:00:00.000Z",
      data: {
        expenses: [expense({ id: "restored-expense", categoryId: "restored-category" })],
        recurringExpenses: [recurringExpense({ id: "restored-recurring-expense", categoryId: "restored-category" })],
        plannedExpenses: [],
        categories: [category({ id: "restored-category", label: "Restored" })],
        settings: [{ key: "language", value: "it" }],
      },
    };

    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          expenses: [expense({ id: "restored-expense", categoryId: "missing-category" })],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          expenses: [
            expense({ id: "duplicate-expense", categoryId: "restored-category" }),
            expense({ id: "duplicate-expense", categoryId: "restored-category" }),
          ],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          categories: [category({ id: "restored-category", label: "   " })],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          categories: [
            category({ id: "first-category", label: "Duplicate" }),
            category({ id: "second-category", label: " duplicate " }),
          ],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          categories: [category({ id: "restored-category", label: "Restored", isHidden: true })],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          recurringExpenses: [
            recurringExpense({ id: "duplicate-recurring", categoryId: "restored-category" }),
            recurringExpense({ id: "duplicate-recurring", categoryId: "restored-category" }),
          ],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
    expect(() =>
      validateBackupFile({
        ...validBackup,
        data: {
          ...validBackup.data,
          recurringExpenses: [
            recurringExpense({ id: "missing-category-recurring", categoryId: "missing-category" }),
          ],
        },
      })
    ).toThrow("INVALID_BACKUP_FILE");
  });

  it("replaces all stores from a valid backup in one restore operation", async () => {
    await db.expenses.add(expense({ id: "old-expense" }));
    await db.categories.add(category({ id: "old-category", label: "Old" }));
    await saveLanguageSetting("en");

    await restoreBackupFile(
      validateBackupFile({
        appId: "family-expenses-app",
        databaseName: "family-expenses",
        schemaVersion: 5,
        exportedAt: "2026-06-21T10:00:00.000Z",
        data: {
          expenses: [expense({ id: "restored-expense", amountCents: 4200, categoryId: "restored-category" })],
          recurringExpenses: [recurringExpense({ id: "restored-recurring-expense", amountCents: 1250, categoryId: "restored-category" })],
          plannedExpenses: [plannedExpense({ id: "restored-planned-expense", amountCents: 9900, categoryId: "restored-category" })],
          categories: [category({ id: "restored-category", label: "Restored" })],
          settings: [
            { key: "language", value: "it" },
            { key: "lastBackupDownloadedAt", value: "2026-06-20T08:30:00.000Z" },
            { key: "monthlyBudgetCents", value: 125000 },
            { key: "theme", value: "blue" },
          ],
        },
      })
    );

    expect(await db.expenses.toArray()).toEqual([
      expect.objectContaining({ id: "restored-expense", amountCents: 4200 }),
    ]);
    expect(await db.recurringExpenses.toArray()).toEqual([
      expect.objectContaining({ id: "restored-recurring-expense", amountCents: 1250 }),
    ]);
    expect(await db.plannedExpenses.toArray()).toEqual([
      expect.objectContaining({ id: "restored-planned-expense", amountCents: 9900 }),
    ]);
    expect(await db.categories.toArray()).toEqual([
      expect.objectContaining({ id: "restored-category", label: "Restored" }),
    ]);
    await expect(getLanguageSetting()).resolves.toBe("it");
    await expect(getLastBackupDownloadedAt()).resolves.toBe("2026-06-20T08:30:00.000Z");
    await expect(getMonthlyBudgetCents()).resolves.toBe(125000);
    await expect(getThemeSetting()).resolves.toBe("blue");
  });

  it("rolls back the restore when backup insertion fails", async () => {
    await db.expenses.add(expense({ id: "old-expense" }));
    await db.categories.add(category({ id: "old-category", label: "Old" }));
    await saveLanguageSetting("en");

    await expect(
      restoreBackupFile(
        {
          appId: "family-expenses-app",
          databaseName: "family-expenses",
          schemaVersion: 5,
          exportedAt: "2026-06-21T10:00:00.000Z",
          data: {
            expenses: [
              expense({ id: "duplicate-expense", amountCents: 100 }),
              expense({ id: "duplicate-expense", amountCents: 200 }),
            ],
            recurringExpenses: [],
            plannedExpenses: [],
            categories: [category({ id: "restored-category", label: "Restored" })],
            settings: [{ key: "language", value: "it" }],
          },
        } as Parameters<typeof restoreBackupFile>[0]
      )
    ).rejects.toThrow();

    await expect(db.expenses.toArray()).resolves.toEqual([expect.objectContaining({ id: "old-expense" })]);
    await expect(db.categories.toArray()).resolves.toEqual([expect.objectContaining({ id: "old-category" })]);
    await expect(getLanguageSetting()).resolves.toBe("en");
  });

  it("does not overwrite existing user-edited categories when seeding defaults", async () => {
    await db.categories.add(category({ id: "groceries", label: "Market" }));

    await ensureDefaultCategories();

    await expect(db.categories.get("groceries")).resolves.toMatchObject({ label: "Market" });
    expect(await db.categories.count()).toBe(1);
  });

  it("creates a custom category", async () => {
    await createCategory(category({ id: "snacks", label: "Snacks" }));

    await expect(db.categories.get("snacks")).resolves.toMatchObject({
      id: "snacks",
      label: "Snacks",
      isHidden: false,
    });
  });

  it("renames a category without changing expenses", async () => {
    await createExpense(expense({ id: "one", categoryId: "groceries" }));

    await updateCategoryLabel("groceries", "Market");

    await expect(db.categories.get("groceries")).resolves.toMatchObject({ label: "Market" });
    await expect(db.expenses.get("one")).resolves.toMatchObject({ categoryId: "groceries" });
  });

  it("hides a category without changing expenses", async () => {
    await createExpense(expense({ id: "one", categoryId: "groceries" }));

    await hideCategory("groceries");

    await expect(db.categories.get("groceries")).resolves.toMatchObject({ isHidden: true });
    await expect(db.expenses.get("one")).resolves.toMatchObject({ categoryId: "groceries" });
  });

  it("prevents the last active category from being hidden", async () => {
    await db.categories.add(category({ id: "only", label: "Only" }));

    await expect(hideCategory("only")).rejects.toThrow("LAST_ACTIVE_CATEGORY");
    await expect(db.categories.get("only")).resolves.toMatchObject({ isHidden: false });
  });

  it("restores a hidden category", async () => {
    await db.categories.add(category({ id: "snacks", label: "Snacks", isHidden: true }));

    await restoreCategory("snacks");

    await expect(db.categories.get("snacks")).resolves.toMatchObject({ isHidden: false });
  });

  it("persists category expense group collapsed state", async () => {
    await createCategory(category({ id: "snacks", label: "Snacks" }));

    await updateCategoryExpenseGroupCollapsed("snacks", true);

    await expect(db.categories.get("snacks")).resolves.toMatchObject({
      isExpenseGroupCollapsed: true,
    });

    await updateCategoryExpenseGroupCollapsed("snacks", false);

    await expect(db.categories.get("snacks")).resolves.toMatchObject({
      isExpenseGroupCollapsed: false,
    });
  });

  it("lists only active categories for new expenses", async () => {
    await ensureDefaultCategories();
    await hideCategory("groceries");

    const activeCategories = await listActiveCategories();

    expect(activeCategories.some((item) => item.id === "groceries")).toBe(false);
    expect(activeCategories.every((item) => !item.isHidden)).toBe(true);
  });

  it("lists all categories for management", async () => {
    await ensureDefaultCategories();
    await hideCategory("groceries");

    const categories = await listCategories();

    expect(categories.some((item) => item.id === "groceries" && item.isHidden)).toBe(true);
  });

  it("persists a valid expense record", async () => {
    const record = uneditedExpense({ id: "one", amountCents: 1250 });

    await createExpense(record);

    await expect(db.expenses.get("one")).resolves.toEqual(record);
  });

  it("persists recurring expenses separately from actual expenses", async () => {
    const record = recurringExpense({ id: "rent", amountCents: 50000 });

    await createRecurringExpense(record);

    await expect(db.recurringExpenses.get("rent")).resolves.toEqual(record);
    await expect(db.expenses.toArray()).resolves.toEqual([]);
  });

  it("lists recurring expenses by creation time", async () => {
    await db.recurringExpenses.bulkPut([
      recurringExpense({ id: "newer", createdAt: "2026-06-10T11:00:00.000Z" }),
      recurringExpense({ id: "older", createdAt: "2026-06-10T10:00:00.000Z" }),
    ]);

    const results = await listRecurringExpenses();

    expect(results.map((record) => record.id)).toEqual(["older", "newer"]);
  });

  it("updates and deletes recurring expenses without changing generated actual expenses", async () => {
    await db.recurringExpenses.put(recurringExpense({ id: "rent", amountCents: 50000 }));
    await db.expenses.put(
      expense({
        id: "actual-rent",
        amountCents: 50000,
        isRecurringExpense: true,
        recurringExpenseId: "rent",
        recurringExpenseMonth: "2026-06",
      })
    );

    await updateRecurringExpense(recurringExpense({ id: "rent", amountCents: 60000 }));
    await deleteRecurringExpense("rent");

    await expect(db.recurringExpenses.get("rent")).resolves.toBeUndefined();
    await expect(db.expenses.get("actual-rent")).resolves.toMatchObject({
      amountCents: 50000,
      recurringExpenseId: "rent",
    });
  });

  it("persists planned expenses separately from actual expenses", async () => {
    const record = plannedExpense({ id: "camp", amountCents: 25000, plannedMonth: "2026-07" });

    await createPlannedExpense(record);

    await expect(db.plannedExpenses.get("camp")).resolves.toEqual(record);
    await expect(db.expenses.toArray()).resolves.toEqual([]);
  });

  it("gets, lists, updates, and deletes planned expenses by planned month", async () => {
    await db.plannedExpenses.bulkPut([
      plannedExpense({ id: "newer", plannedMonth: "2026-07", createdAt: "2026-06-10T11:00:00.000Z" }),
      plannedExpense({ id: "older", plannedMonth: "2026-07", createdAt: "2026-06-10T10:00:00.000Z" }),
      plannedExpense({ id: "other-month", plannedMonth: "2026-08", createdAt: "2026-06-10T09:00:00.000Z" }),
    ]);

    await expect(getPlannedExpense("older")).resolves.toMatchObject({ id: "older" });
    await expect(listPlannedExpensesForMonth("2026-07")).resolves.toEqual([
      expect.objectContaining({ id: "older" }),
      expect.objectContaining({ id: "newer" }),
    ]);

    await updatePlannedExpense(plannedExpense({ id: "older", amountCents: 4500, plannedMonth: "2026-07" }));
    await expect(db.plannedExpenses.get("older")).resolves.toMatchObject({ amountCents: 4500 });

    await deletePlannedExpense("older");
    await expect(db.plannedExpenses.get("older")).resolves.toBeUndefined();
  });

  it("creates an actual expense from a recurring expense once per month", async () => {
    const source = recurringExpense({ id: "rent", amountCents: 50000 });
    const generated = uneditedExpense({
      id: "actual-rent",
      amountCents: 50000,
      isRecurringExpense: true,
      recurringExpenseId: "rent",
      recurringExpenseMonth: "2026-06",
    });

    await createExpenseFromRecurringExpense(source, generated);

    await expect(db.expenses.get("actual-rent")).resolves.toMatchObject({
      isRecurringExpense: true,
      recurringExpenseId: "rent",
      recurringExpenseMonth: "2026-06",
    });
    await expect(db.expenses.get("actual-rent")).resolves.not.toHaveProperty("updatedAt");
    await expect(createExpenseFromRecurringExpense(source, expense({
      id: "actual-rent-again",
      isRecurringExpense: true,
      recurringExpenseId: "rent",
      recurringExpenseMonth: "2026-06",
    }))).rejects.toThrow("RECURRING_EXPENSE_ALREADY_ADDED");
  });

  it("creates an actual expense from a planned expense and removes the planned record", async () => {
    const currentMonth = currentMonthKey();
    const source = plannedExpense({ id: "camp", amountCents: 25000, plannedMonth: currentMonth, note: "Camp" });
    const generated = uneditedExpense({
      id: "actual-camp",
      amountCents: 25000,
      categoryId: "groceries",
      date: `${currentMonth}-17`,
      note: "Camp",
    });

    await db.plannedExpenses.put(source);
    await createExpenseFromPlannedExpense(source, generated);

    await expect(db.expenses.get("actual-camp")).resolves.toEqual(generated);
    await expect(db.expenses.get("actual-camp")).resolves.not.toHaveProperty("updatedAt");
    await expect(db.plannedExpenses.get("camp")).resolves.toBeUndefined();
  });

  it("rejects planned expense conversion outside the planned current month", async () => {
    const expiredMonth = shiftMonth(currentMonthKey(), -1);
    const source = plannedExpense({ id: "camp", amountCents: 25000, plannedMonth: expiredMonth });
    const generated = uneditedExpense({
      id: "actual-camp",
      amountCents: 25000,
      categoryId: "groceries",
      date: `${currentMonthKey()}-01`,
    });

    await db.plannedExpenses.put(source);

    await expect(createExpenseFromPlannedExpense(source, generated)).rejects.toThrow(
      "INVALID_PLANNED_EXPENSE_CONVERSION"
    );
    await expect(db.expenses.get("actual-camp")).resolves.toBeUndefined();
    await expect(db.plannedExpenses.get("camp")).resolves.toEqual(source);
  });

  it("rejects planned expense conversion when the generated date is outside the planned month", async () => {
    const currentMonth = currentMonthKey();
    const nextMonth = shiftMonth(currentMonth, 1);
    const source = plannedExpense({ id: "camp", amountCents: 25000, plannedMonth: currentMonth });
    const generated = uneditedExpense({
      id: "actual-camp",
      amountCents: 25000,
      categoryId: "groceries",
      date: `${nextMonth}-01`,
    });

    await db.plannedExpenses.put(source);

    await expect(createExpenseFromPlannedExpense(source, generated)).rejects.toThrow(
      "INVALID_PLANNED_EXPENSE_CONVERSION"
    );
    await expect(db.expenses.get("actual-camp")).resolves.toBeUndefined();
    await expect(db.plannedExpenses.get("camp")).resolves.toEqual(source);
  });

  it("rejects planned expense conversion when the persisted planned expense has changed", async () => {
    const currentMonth = currentMonthKey();
    const staleSource = plannedExpense({ id: "camp", amountCents: 25000, plannedMonth: currentMonth });
    const updatedSource = plannedExpense({ id: "camp", amountCents: 30000, plannedMonth: currentMonth });
    const generated = uneditedExpense({
      id: "actual-camp",
      amountCents: 25000,
      categoryId: "groceries",
      date: `${currentMonth}-17`,
    });

    await db.plannedExpenses.put(updatedSource);

    await expect(createExpenseFromPlannedExpense(staleSource, generated)).rejects.toThrow(
      "INVALID_PLANNED_EXPENSE_CONVERSION"
    );
    await expect(db.expenses.get("actual-camp")).resolves.toBeUndefined();
    await expect(db.plannedExpenses.get("camp")).resolves.toEqual(updatedSource);
  });

  it("guarantees default categories exist before inserting an expense", async () => {
    await createExpense(expense({ id: "one" }));

    expect(await db.categories.count()).toBe(predefinedCategories.length);
  });

  it("gets an expense by id", async () => {
    const record = expense({ id: "one" });

    await db.expenses.put(record);

    await expect(getExpense("one")).resolves.toEqual(record);
  });

  it("updates an expense record", async () => {
    await db.expenses.put(expense({ id: "one", amountCents: 100 }));

    await updateExpense(expense({ id: "one", amountCents: 2500 }));

    await expect(db.expenses.get("one")).resolves.toMatchObject({
      id: "one",
      amountCents: 2500,
    });
  });

  it("deletes an expense record", async () => {
    await db.expenses.put(expense({ id: "one" }));

    await deleteExpense("one");

    await expect(db.expenses.get("one")).resolves.toBeUndefined();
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
