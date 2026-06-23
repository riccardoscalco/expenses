import "fake-indexeddb/auto";

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import i18n from "../i18n";
import { LanguageProvider } from "../i18n/LanguageProvider";
import { db, getLanguageSetting, getLastBackupDownloadedAt, saveLastBackupDownloadedAt } from "../lib/db";
import { SettingsPage } from "./SettingsPage";
import type { Category, Expense, RecurringExpense } from "../types";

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

function backupJson(data: {
  expenses?: Expense[];
  recurringExpenses?: RecurringExpense[];
  categories?: Category[];
  settings?: Array<{ key: "language"; value: "en" | "it" } | { key: "lastBackupDownloadedAt"; value: string }>;
}) {
  return JSON.stringify({
    appId: "family-expenses-app",
    databaseName: "family-expenses",
    schemaVersion: 4,
    exportedAt: "2026-06-21T10:00:00.000Z",
    data: {
      expenses: data.expenses ?? [],
      recurringExpenses: data.recurringExpenses ?? [],
      categories: data.categories ?? [],
      settings: data.settings ?? [],
    },
  });
}

function renderSettingsPage() {
  render(
    <LanguageProvider>
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>
    </LanguageProvider>
  );
}

describe("SettingsPage language selector", () => {
  let anchorClick: ReturnType<typeof vi.spyOn>;
  let createObjectUrl: ReturnType<typeof vi.spyOn>;
  let revokeObjectUrl: ReturnType<typeof vi.spyOn>;
  let exportedBlob: Blob | null;

  beforeEach(async () => {
    await db.delete();
    await db.open();
    await i18n.changeLanguage("en");
    exportedBlob = null;
    anchorClick = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    createObjectUrl = vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
      exportedBlob = blob as Blob;
      return "blob:backup";
    });
    revokeObjectUrl = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  });

  afterEach(async () => {
    anchorClick.mockRestore();
    createObjectUrl.mockRestore();
    revokeObjectUrl.mockRestore();
    await db.delete();
    await i18n.changeLanguage("en");
  });

  it("renders Italian UI text after selecting Italian and persists the choice", async () => {
    const user = userEvent.setup();

    renderSettingsPage();

    await user.selectOptions(screen.getByLabelText("Language"), "it");

    expect(await screen.findByText("Impostazioni")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Gestisci impostazioni app" })).toBeInTheDocument();
    expect(screen.getByText("Scegli la lingua usata nell'app.")).toBeInTheDocument();
    expect(screen.getByText("Gestisci le categorie usate per organizzare le spese.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Gestisci categorie" })).toBeInTheDocument();
    await waitFor(async () => {
      await expect(getLanguageSetting()).resolves.toBe("it");
    });
  });

  it("downloads a complete JSON backup from the settings page", async () => {
    const user = userEvent.setup();
    await db.expenses.add(expense({ id: "one" }));
    await db.categories.add(category({ id: "snacks", label: "Snacks" }));
    await saveLastBackupDownloadedAt("2026-06-20T08:30:00.000Z");

    renderSettingsPage();

    await user.click(screen.getByRole("button", { name: "Download backup" }));

    expect(await screen.findByText("Backup downloaded.")).toBeInTheDocument();
    expect(anchorClick).toHaveBeenCalled();
    await waitFor(() => expect(revokeObjectUrl).toHaveBeenCalledWith("blob:backup"));
    expect(exportedBlob).not.toBeNull();

    const exported = JSON.parse(await exportedBlob!.text());

    expect(exported).toMatchObject({
      appId: "family-expenses-app",
      databaseName: "family-expenses",
      schemaVersion: 4,
      data: {
        expenses: [expect.objectContaining({ id: "one" })],
        recurringExpenses: [],
        categories: [expect.objectContaining({ id: "snacks" })],
        settings: [expect.objectContaining({ key: "lastBackupDownloadedAt", value: expect.any(String) })],
      },
    });
    expect(exported.exportedAt).toEqual(expect.any(String));
    const exportedBackupTimestamp = exported.data.settings.find(
      (setting: { key: string }) => setting.key === "lastBackupDownloadedAt"
    )?.value;

    expect(exportedBackupTimestamp).not.toBe("2026-06-20T08:30:00.000Z");
    await expect(getLastBackupDownloadedAt()).resolves.toBe(exportedBackupTimestamp);
  });

  it("rejects an invalid restore file without changing IndexedDB", async () => {
    const user = userEvent.setup();
    await db.expenses.add(expense({ id: "existing" }));

    renderSettingsPage();

    await user.upload(
      screen.getByLabelText("Choose backup file"),
      new File(["{}"], "invalid.json", { type: "application/json" })
    );

    expect(await screen.findByText("The backup could not be restored. Check the file and try again.")).toBeInTheDocument();
    await expect(db.expenses.toArray()).resolves.toEqual([expect.objectContaining({ id: "existing" })]);
  });

  it("requires confirmation before replacing app data from a valid backup", async () => {
    const user = userEvent.setup();
    await db.expenses.add(expense({ id: "old-expense" }));
    await db.categories.add(category({ id: "old-category", label: "Old" }));

    renderSettingsPage();

    await user.upload(
      screen.getByLabelText("Choose backup file"),
      new File(
        [
          backupJson({
            expenses: [expense({ id: "restored-expense", amountCents: 9900, categoryId: "restored-category" })],
            categories: [category({ id: "restored-category", label: "Restored" })],
            settings: [{ key: "language", value: "it" }],
          }),
        ],
        "backup.json",
        { type: "application/json" }
      )
    );

    expect(await screen.findByRole("dialog", { name: "Replace current data?" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "Replace data" })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog", { name: "Replace current data?" })).not.toBeInTheDocument();
    await expect(db.expenses.toArray()).resolves.toEqual([expect.objectContaining({ id: "old-expense" })]);

    await user.upload(
      screen.getByLabelText("Choose backup file"),
      new File(
        [
          backupJson({
            expenses: [expense({ id: "restored-expense", amountCents: 9900, categoryId: "restored-category" })],
            categories: [category({ id: "restored-category", label: "Restored" })],
            settings: [{ key: "language", value: "it" }],
          }),
        ],
        "backup.json",
        { type: "application/json" }
      )
    );
    await user.click(await screen.findByRole("button", { name: "Replace data" }));

    expect(await screen.findByText("Backup ripristinato.")).toBeInTheDocument();
    await expect(db.expenses.toArray()).resolves.toEqual([
      expect.objectContaining({ id: "restored-expense", amountCents: 9900 }),
    ]);
    await expect(db.categories.toArray()).resolves.toEqual([
      expect.objectContaining({ id: "restored-category", label: "Restored" }),
    ]);
    await expect(getLanguageSetting()).resolves.toBe("it");
  });
});
