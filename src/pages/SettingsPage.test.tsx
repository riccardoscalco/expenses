import "fake-indexeddb/auto";

import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import i18n from "../i18n";
import { LanguageProvider } from "../i18n/LanguageProvider";
import {
  db,
  getLanguageSetting,
  getLastBackupDownloadedAt,
  getMonthlyBudgetCents,
  getThemeSetting,
  saveLastBackupDownloadedAt,
  saveMonthlyBudgetCents,
  saveThemeSetting,
} from "../lib/db";
import { SettingsPage } from "./SettingsPage";
import type { AppSetting, Category, Expense, PlannedExpense, RecurringExpense } from "../types";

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

function recurringExpense(overrides: Partial<RecurringExpense>): RecurringExpense {
  return {
    id: "recurring-id",
    amountCents: 1200,
    categoryId: "groceries",
    note: "",
    recurrence: "monthly",
    createdAt: "2026-06-10T10:00:00.000Z",
    updatedAt: "2026-06-10T10:00:00.000Z",
    ...overrides,
  };
}

function backupJson(data: {
  expenses?: Expense[];
  recurringExpenses?: RecurringExpense[];
  plannedExpenses?: PlannedExpense[];
  categories?: Category[];
  settings?: AppSetting[];
}) {
  return JSON.stringify({
    appId: "family-expenses-app",
    databaseName: "family-expenses",
    schemaVersion: 5,
    exportedAt: "2026-06-21T10:00:00.000Z",
    data: {
      expenses: data.expenses ?? [],
      recurringExpenses: data.recurringExpenses ?? [],
      plannedExpenses: data.plannedExpenses ?? [],
      categories: data.categories ?? [],
      settings: data.settings ?? [],
    },
  });
}

async function gzipText(text: string) {
  const stream = new Response(text).body;

  if (!stream) {
    throw new Error("Compression streams are unavailable in tests");
  }

  const gzipStream = stream.pipeThrough(new CompressionStream("gzip"));
  const compressedBuffer = await new Response(gzipStream).arrayBuffer();

  return new Blob([compressedBuffer], { type: "application/gzip" });
}

async function gunzipBlob(blob: Blob) {
  const stream = new Response(await blob.arrayBuffer()).body;

  if (!stream) {
    throw new Error("Decompression streams are unavailable in tests");
  }

  const decompressedStream = stream.pipeThrough(new DecompressionStream("gzip"));

  return new Response(decompressedStream).text();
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

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((promiseResolve, promiseReject) => {
    resolve = promiseResolve;
    reject = promiseReject;
  });

  return { promise, reject, resolve };
}

describe("SettingsPage language selector", () => {
  let anchorClick: ReturnType<typeof vi.spyOn>;
  let createObjectUrl: ReturnType<typeof vi.spyOn>;
  let revokeObjectUrl: ReturnType<typeof vi.spyOn>;
  let exportedBlob: Blob | null;
  let downloadedFileName = "";

  beforeEach(async () => {
    await db.delete();
    await db.open();
    await i18n.changeLanguage("en");
    localStorage.clear();
    document.documentElement.dataset.theme = "neutral";
    exportedBlob = null;
    downloadedFileName = "";
    anchorClick = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      downloadedFileName = this.download;
    });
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
    localStorage.clear();
    document.documentElement.dataset.theme = "neutral";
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

  it("applies and persists the selected color theme", async () => {
    const user = userEvent.setup();

    renderSettingsPage();

    await waitFor(() => expect(screen.getByLabelText("Theme")).toHaveValue("neutral"));
    expect(document.documentElement.dataset.theme).toBe("neutral");

    await user.selectOptions(screen.getByLabelText("Theme"), "purple");

    expect(screen.getByLabelText("Theme")).toHaveValue("purple");
    expect(document.documentElement.dataset.theme).toBe("purple");
    await expect(getThemeSetting()).resolves.toBe("purple");
  });

  it("loads and saves a valid positive monthly budget automatically", async () => {
    const user = userEvent.setup();

    renderSettingsPage();

    const input = await screen.findByLabelText("Monthly budget");

    await user.type(input, "1200,50");
    await user.tab();

    await waitFor(async () => {
      await expect(getMonthlyBudgetCents()).resolves.toBe(120050);
    });
    expect(screen.queryByText("Enter a positive amount with up to two decimal places.")).not.toBeInTheDocument();
  });

  it("clears the stored monthly budget when the empty field is committed", async () => {
    const user = userEvent.setup();
    await saveMonthlyBudgetCents(125000);

    renderSettingsPage();

    const input = await screen.findByLabelText("Monthly budget");
    await waitFor(() => expect(input).toHaveValue("1250.00"));

    await user.clear(input);
    await user.tab();

    await waitFor(async () => {
      await expect(getMonthlyBudgetCents()).resolves.toBeUndefined();
    });
  });

  it("keeps the stored monthly budget while an empty replacement is still being edited", async () => {
    const user = userEvent.setup();
    await saveMonthlyBudgetCents(370000);

    renderSettingsPage();

    const input = await screen.findByLabelText("Monthly budget");
    await waitFor(() => expect(input).toHaveValue("3700.00"));

    await user.clear(input);

    expect(input).toHaveValue("");
    await expect(getMonthlyBudgetCents()).resolves.toBe(370000);

    await user.type(input, "12.345");
    await user.tab();

    expect(await screen.findByText("Enter a positive amount with up to two decimal places.")).toBeInTheDocument();
    await expect(getMonthlyBudgetCents()).resolves.toBe(370000);
  });

  it.each(["0", "-10", "abc", "12.345"])(
    "rejects invalid monthly budget input %s without persisting it",
    async (value) => {
      const user = userEvent.setup();

      renderSettingsPage();

      const input = await screen.findByLabelText("Monthly budget");
      await user.click(input);
      await user.paste(value);
      await user.tab();

      expect(await screen.findByText("Enter a positive amount with up to two decimal places.")).toBeInTheDocument();
      await expect(getMonthlyBudgetCents()).resolves.toBeUndefined();
    }
  );

  it("does not persist a valid prefix while typing an invalid monthly budget", async () => {
    const user = userEvent.setup();

    renderSettingsPage();

    const input = await screen.findByLabelText("Monthly budget");
    await user.type(input, "12.345");

    expect(await screen.findByText("Enter a positive amount with up to two decimal places.")).toBeInTheDocument();
    await expect(getMonthlyBudgetCents()).resolves.toBeUndefined();
  });

  it("keeps the stored monthly budget when typed replacement input is invalid", async () => {
    const user = userEvent.setup();
    await saveMonthlyBudgetCents(370000);

    renderSettingsPage();

    const input = await screen.findByLabelText("Monthly budget");
    await waitFor(() => expect(input).toHaveValue("3700.00"));

    await user.click(input);
    await user.keyboard("{Control>}a{/Control}12.345");

    expect(input).toHaveValue("12.345");
    expect(await screen.findByText("Enter a positive amount with up to two decimal places.")).toBeInTheDocument();
    await expect(getMonthlyBudgetCents()).resolves.toBe(370000);
  });

  it("shows a visible error when saving the monthly budget fails", async () => {
    const user = userEvent.setup();

    renderSettingsPage();

    const input = await screen.findByLabelText("Monthly budget");
    await waitFor(() => expect(input).toHaveValue(""));
    const putSetting = vi.spyOn(db.settings, "put").mockRejectedValueOnce(new Error("failed"));

    await user.click(input);
    await user.paste("1200");
    await user.tab();

    expect(await screen.findByText("The monthly budget could not be saved. Try again.")).toBeInTheDocument();

    putSetting.mockRestore();
  });

  it("keeps the user-entered monthly budget when the initial budget load finishes late", async () => {
    const user = userEvent.setup();
    const originalGetSetting = db.settings.get.bind(db.settings);
    const budgetLoad = deferred<AppSetting | undefined>();
    const getSetting = vi.spyOn(db.settings, "get").mockImplementation(((key: string) => {
      if (key === "monthlyBudgetCents") {
        return budgetLoad.promise as ReturnType<typeof db.settings.get>;
      }

      return originalGetSetting(key as AppSetting["key"]);
    }) as typeof db.settings.get);

    renderSettingsPage();

    const input = await screen.findByLabelText("Monthly budget");
    await user.type(input, "1200");
    await user.keyboard("{Enter}");

    expect(input).toHaveValue("1200");

    await act(async () => {
      budgetLoad.resolve({ key: "monthlyBudgetCents", value: 99000 });
      await budgetLoad.promise;
    });

    getSetting.mockRestore();

    expect(input).toHaveValue("1200");
    await waitFor(async () => {
      await expect(getMonthlyBudgetCents()).resolves.toBe(120000);
    });
  });

  it("keeps the latest selected theme when the initial theme load finishes late", async () => {
    const user = userEvent.setup();
    const originalGetSetting = db.settings.get.bind(db.settings);
    const themeLoad = deferred<AppSetting | undefined>();
    const getSetting = vi.spyOn(db.settings, "get").mockImplementation(((key: string) => {
      if (key === "theme") {
        return themeLoad.promise as ReturnType<typeof db.settings.get>;
      }

      return originalGetSetting(key as AppSetting["key"]);
    }) as typeof db.settings.get);

    renderSettingsPage();

    await user.selectOptions(screen.getByLabelText("Theme"), "purple");

    expect(screen.getByLabelText("Theme")).toHaveValue("purple");
    expect(document.documentElement.dataset.theme).toBe("purple");

    await act(async () => {
      themeLoad.resolve({ key: "theme", value: "blue" });
      await themeLoad.promise;
    });

    getSetting.mockRestore();

    expect(screen.getByLabelText("Theme")).toHaveValue("purple");
    expect(document.documentElement.dataset.theme).toBe("purple");
    await expect(getThemeSetting()).resolves.toBe("purple");
  });

  it("falls back to neutral when the stored theme is not recognized", async () => {
    await db.settings.put({ key: "theme", value: "green" } as unknown as AppSetting);

    renderSettingsPage();

    await waitFor(() => expect(screen.getByLabelText("Theme")).toHaveValue("neutral"));
  });

  it("downloads a complete gzip-compressed minified JSON backup from the settings page", async () => {
    const user = userEvent.setup();
    await db.expenses.add(expense({ id: "one" }));
    await db.recurringExpenses.add(recurringExpense({ id: "monthly-rent", categoryId: "snacks" }));
    await db.categories.add(category({ id: "snacks", label: "Snacks" }));
    await saveLastBackupDownloadedAt("2026-06-20T08:30:00.000Z");
    await saveMonthlyBudgetCents(125000);
    await saveThemeSetting("blue");

    renderSettingsPage();

    await user.click(screen.getByRole("button", { name: "Download backup" }));

    expect(await screen.findByText("Backup downloaded.")).toBeInTheDocument();
    expect(anchorClick).toHaveBeenCalled();
    await waitFor(() => expect(revokeObjectUrl).toHaveBeenCalledWith("blob:backup"));
    expect(exportedBlob).not.toBeNull();
    expect(exportedBlob!.type).toBe("application/gzip");
    expect(downloadedFileName).toMatch(/^family-expenses-backup-\d{4}-\d{2}-\d{2}\.json\.gz$/);

    const exportedText = await gunzipBlob(exportedBlob!);
    expect(exportedText).toBe(JSON.stringify(JSON.parse(exportedText)));

    const exported = JSON.parse(exportedText);

    expect(exported).toMatchObject({
      appId: "family-expenses-app",
      databaseName: "family-expenses",
      schemaVersion: 5,
      data: {
        expenses: [expect.objectContaining({ id: "one" })],
        recurringExpenses: [expect.objectContaining({ id: "monthly-rent" })],
        plannedExpenses: [],
        categories: [expect.objectContaining({ id: "snacks" })],
        settings: expect.arrayContaining([
          expect.objectContaining({ key: "lastBackupDownloadedAt", value: expect.any(String) }),
          { key: "monthlyBudgetCents", value: 125000 },
        ]),
      },
    });
    expect(exported.data.settings).toContainEqual({ key: "theme", value: "blue" });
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

  it("requires confirmation before replacing app data from a valid uncompressed development backup", async () => {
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
            settings: [
              { key: "language", value: "it" },
              { key: "monthlyBudgetCents", value: 99000 },
              { key: "theme", value: "blue" },
            ],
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
            settings: [
              { key: "language", value: "it" },
              { key: "monthlyBudgetCents", value: 99000 },
              { key: "theme", value: "blue" },
            ],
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
    await expect(getMonthlyBudgetCents()).resolves.toBe(99000);
    await expect(getThemeSetting()).resolves.toBe("blue");
    expect(document.documentElement.dataset.theme).toBe("blue");
    expect(screen.getByLabelText("Tema")).toHaveValue("blue");
  });

  it("decompresses a gzip backup before restoring app data", async () => {
    const user = userEvent.setup();
    await db.expenses.add(expense({ id: "old-expense" }));
    await db.recurringExpenses.add(recurringExpense({ id: "old-recurring" }));
    await db.categories.add(category({ id: "old-category", label: "Old" }));
    const compressedBackup = await gzipText(
      backupJson({
        expenses: [expense({ id: "restored-expense", amountCents: 9900, categoryId: "restored-category" })],
        recurringExpenses: [recurringExpense({ id: "restored-recurring", categoryId: "restored-category" })],
        plannedExpenses: [],
        categories: [category({ id: "restored-category", label: "Restored" })],
        settings: [
          { key: "language", value: "it" },
          { key: "monthlyBudgetCents", value: 99000 },
          { key: "theme", value: "blue" },
        ],
      })
    );

    renderSettingsPage();

    await user.upload(
      screen.getByLabelText("Choose backup file"),
      new File([compressedBackup], "backup.json.gz", { type: "application/gzip" })
    );
    await user.click(await screen.findByRole("button", { name: "Replace data" }));

    expect(await screen.findByText("Backup ripristinato.")).toBeInTheDocument();
    await expect(db.expenses.toArray()).resolves.toEqual([
      expect.objectContaining({ id: "restored-expense", amountCents: 9900 }),
    ]);
    await expect(db.recurringExpenses.toArray()).resolves.toEqual([
      expect.objectContaining({ id: "restored-recurring" }),
    ]);
    await expect(db.categories.toArray()).resolves.toEqual([
      expect.objectContaining({ id: "restored-category", label: "Restored" }),
    ]);
    await expect(getLanguageSetting()).resolves.toBe("it");
    await expect(getMonthlyBudgetCents()).resolves.toBe(99000);
    await expect(getThemeSetting()).resolves.toBe("blue");
    expect(document.documentElement.dataset.theme).toBe("blue");
  });

  it("rejects invalid gzip content without changing IndexedDB", async () => {
    const user = userEvent.setup();
    await db.expenses.add(expense({ id: "existing" }));

    renderSettingsPage();

    await user.upload(
      screen.getByLabelText("Choose backup file"),
      new File(["not gzip"], "backup.json.gz", { type: "application/gzip" })
    );

    expect(await screen.findByText("The backup could not be restored. Check the file and try again.")).toBeInTheDocument();
    await expect(db.expenses.toArray()).resolves.toEqual([expect.objectContaining({ id: "existing" })]);
  });
});
