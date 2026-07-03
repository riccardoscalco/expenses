import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import i18n from "../i18n";
import { predefinedCategories } from "../lib/categories";
import {
  createBackupFile,
  createExpenseFromPlannedExpense,
  createExpenseFromRecurringExpense,
  deleteLastBackupDownloadedAt,
  getLastBackupDownloadedAt,
  getMonthlyBudgetCents,
  listCategories,
  listExpensesForMonth,
  listPlannedExpensesForMonth,
  listRecurringExpenses,
  saveLastBackupDownloadedAt,
  updateCategoryExpenseGroupCollapsed,
} from "../lib/db";
import type { Category, Expense, PlannedExpense, RecurringExpense } from "../types";
import { ExpensesListPage } from "./ExpensesListPage";

vi.mock("../lib/db", () => ({
  createBackupFile: vi.fn(),
  createExpenseFromPlannedExpense: vi.fn(),
  createExpenseFromRecurringExpense: vi.fn(),
  deleteLastBackupDownloadedAt: vi.fn(),
  getLastBackupDownloadedAt: vi.fn(),
  getMonthlyBudgetCents: vi.fn(),
  listCategories: vi.fn(),
  listExpensesForMonth: vi.fn(),
  listPlannedExpensesForMonth: vi.fn(),
  listRecurringExpenses: vi.fn(),
  saveLastBackupDownloadedAt: vi.fn(),
  updateCategoryExpenseGroupCollapsed: vi.fn(),
}));

vi.mock("../lib/date", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/date")>();

  return {
    ...actual,
    currentMonthKey: () => "2026-06",
  };
});

const mockedListCategories = vi.mocked(listCategories);
const mockedCreateBackupFile = vi.mocked(createBackupFile);
const mockedCreateExpenseFromPlannedExpense = vi.mocked(createExpenseFromPlannedExpense);
const mockedCreateExpenseFromRecurringExpense = vi.mocked(createExpenseFromRecurringExpense);
const mockedDeleteLastBackupDownloadedAt = vi.mocked(deleteLastBackupDownloadedAt);
const mockedGetLastBackupDownloadedAt = vi.mocked(getLastBackupDownloadedAt);
const mockedGetMonthlyBudgetCents = vi.mocked(getMonthlyBudgetCents);
const mockedListExpensesForMonth = vi.mocked(listExpensesForMonth);
const mockedListPlannedExpensesForMonth = vi.mocked(listPlannedExpensesForMonth);
const mockedListRecurringExpenses = vi.mocked(listRecurringExpenses);
const mockedSaveLastBackupDownloadedAt = vi.mocked(saveLastBackupDownloadedAt);
const mockedUpdateCategoryExpenseGroupCollapsed = vi.mocked(updateCategoryExpenseGroupCollapsed);

function LocationProbe() {
  const location = useLocation();
  return <output aria-label="current location">{`${location.pathname}${location.search}`}</output>;
}

function renderExpensesListPage(initialEntry: string) {
  const router = createMemoryRouter(
    [
      {
        path: "/expenses",
        element: (
          <>
            <ExpensesListPage />
            <LocationProbe />
          </>
        ),
      },
      { path: "/expenses/new", element: <LocationProbe /> },
      { path: "/expenses/:expenseId/edit", element: <LocationProbe /> },
    ],
    { initialEntries: [initialEntry] }
  );

  render(<RouterProvider router={router} />);
}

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

describe("ExpensesListPage", () => {
  beforeEach(() => {
    mockedCreateBackupFile.mockResolvedValue({
      appId: "family-expenses-app",
      databaseName: "family-expenses",
      schemaVersion: 5,
      exportedAt: "2026-06-21T10:00:00.000Z",
      data: {
        expenses: [],
        recurringExpenses: [],
        plannedExpenses: [],
        categories: [],
        settings: [],
      },
    });
    mockedGetLastBackupDownloadedAt.mockResolvedValue(undefined);
    mockedGetMonthlyBudgetCents.mockResolvedValue(undefined);
    mockedListCategories.mockResolvedValue(predefinedCategories);
    mockedCreateExpenseFromPlannedExpense.mockResolvedValue(undefined);
    mockedCreateExpenseFromRecurringExpense.mockResolvedValue(undefined);
    mockedListExpensesForMonth.mockResolvedValue([]);
    mockedListPlannedExpensesForMonth.mockResolvedValue([]);
    mockedListRecurringExpenses.mockResolvedValue([]);
    mockedDeleteLastBackupDownloadedAt.mockResolvedValue(undefined);
    mockedSaveLastBackupDownloadedAt.mockResolvedValue(undefined);
    mockedUpdateCategoryExpenseGroupCollapsed.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("uses the current month when the query parameter is missing", async () => {
    renderExpensesListPage("/expenses");

    await waitFor(() => {
      expect(mockedListExpensesForMonth).toHaveBeenCalledWith("2026-06-01", "2026-07-01");
    });
  });

  it("falls back to the current month when the query parameter is invalid", async () => {
    renderExpensesListPage("/expenses?month=2026-99");

    await waitFor(() => {
      expect(mockedListExpensesForMonth).toHaveBeenCalledWith("2026-06-01", "2026-07-01");
    });
  });

  it("shows loading before the async list resolves", () => {
    mockedListExpensesForMonth.mockReturnValueOnce(new Promise(() => {}));

    renderExpensesListPage("/expenses?month=2026-06");

    expect(screen.getByText("Loading expenses...")).toBeInTheDocument();
  });

  it("shows the empty state when no expenses resolve", async () => {
    mockedListExpensesForMonth.mockResolvedValueOnce([]);

    renderExpensesListPage("/expenses?month=2026-06");

    expect(await screen.findByText("No expenses for this month")).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /monthly budget/i })).not.toBeInTheDocument();
    const backupSection = screen.getByRole("region", { name: "Data backup" });

    expect(within(backupSection).getByText("No backup downloaded")).toBeInTheDocument();
    expect(within(backupSection).getByRole("button", { name: "Download backup" })).toBeInTheDocument();
  });

  it("keeps the month total aligned right when no monthly budget is configured", async () => {
    mockedListExpensesForMonth.mockResolvedValueOnce([
      expense({ id: "one", amountCents: 1250, note: "Market" }),
    ]);

    renderExpensesListPage("/expenses?month=2026-06");

    const totalBlock = (await screen.findByText("Month total")).closest("div");
    const monthTotalSection = totalBlock?.parentElement;

    expect(totalBlock).not.toBeNull();
    expect(monthTotalSection).toHaveClass("items-end");
    expect(monthTotalSection).toHaveClass("sm:justify-end");
    expect(screen.queryByRole("img", { name: /monthly budget/i })).not.toBeInTheDocument();
  });

  it("does not block expense rendering when the monthly budget cannot be loaded", async () => {
    mockedGetMonthlyBudgetCents.mockRejectedValueOnce(new Error("failed"));
    mockedListExpensesForMonth.mockResolvedValueOnce([
      expense({ id: "one", amountCents: 1250, note: "Market" }),
    ]);

    renderExpensesListPage("/expenses?month=2026-06");

    expect(await screen.findByText("Market")).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /monthly budget/i })).not.toBeInTheDocument();
  });

  it("downloads a backup from the reminder and saves the latest successful timestamp", async () => {
    const user = userEvent.setup();
    const anchorClick = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const createObjectUrl = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:backup");
    const revokeObjectUrl = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});

    renderExpensesListPage("/expenses?month=2026-06");

    await user.click(await screen.findByRole("button", { name: "Download backup" }));

    expect(await screen.findByText("Backup downloaded.")).toBeInTheDocument();
    expect(screen.getByText(/Last backup downloaded:/)).toBeInTheDocument();
    expect(mockedCreateBackupFile).toHaveBeenCalled();
    expect(mockedSaveLastBackupDownloadedAt).toHaveBeenCalledWith(expect.any(String));
    expect(anchorClick).toHaveBeenCalled();
    await waitFor(() => expect(revokeObjectUrl).toHaveBeenCalledWith("blob:backup"));

    anchorClick.mockRestore();
    createObjectUrl.mockRestore();
    revokeObjectUrl.mockRestore();
  });

  it("keeps the previous backup timestamp when reminder download fails", async () => {
    const user = userEvent.setup();
    const existingTimestamp = "2026-06-20T08:30:00.000Z";

    mockedGetLastBackupDownloadedAt.mockResolvedValue(existingTimestamp);
    mockedCreateBackupFile.mockRejectedValueOnce(new Error("failed"));

    renderExpensesListPage("/expenses?month=2026-06");

    await user.click(await screen.findByRole("button", { name: "Download backup" }));

    expect(await screen.findByText("The backup could not be downloaded. Try again.")).toBeInTheDocument();
    expect(screen.getByText(/Last backup downloaded:/)).toBeInTheDocument();
    expect(mockedSaveLastBackupDownloadedAt).toHaveBeenCalledWith(expect.any(String));
    expect(mockedSaveLastBackupDownloadedAt).toHaveBeenCalledWith(existingTimestamp);
    expect(mockedDeleteLastBackupDownloadedAt).not.toHaveBeenCalled();
  });

  it("removes the temporary backup timestamp when reminder download fails without a previous timestamp", async () => {
    const user = userEvent.setup();

    mockedCreateBackupFile.mockRejectedValueOnce(new Error("failed"));

    renderExpensesListPage("/expenses?month=2026-06");

    await user.click(await screen.findByRole("button", { name: "Download backup" }));

    expect(await screen.findByText("The backup could not be downloaded. Try again.")).toBeInTheDocument();
    expect(screen.getByText("No backup downloaded")).toBeInTheDocument();
    expect(mockedSaveLastBackupDownloadedAt).toHaveBeenCalledWith(expect.any(String));
    expect(mockedDeleteLastBackupDownloadedAt).toHaveBeenCalled();
  });

  it("shows the error state when loading rejects", async () => {
    mockedListExpensesForMonth.mockRejectedValueOnce(new Error("failed"));

    renderExpensesListPage("/expenses?month=2026-06");

    expect(await screen.findByText("Expenses could not be loaded from this browser.")).toBeInTheDocument();
  });

  it("groups populated expenses by category with subtotals and the month total", async () => {
    mockedListExpensesForMonth.mockResolvedValueOnce([
      expense({
        id: "one",
        amountCents: 1250,
        categoryId: "groceries",
        date: "2026-06-10",
        note: "Market",
      }),
      expense({
        id: "two",
        amountCents: 2100,
        categoryId: "transport",
        date: "2026-06-11",
        note: "Train",
      }),
      expense({
        id: "three",
        amountCents: 700,
        categoryId: "groceries",
        date: "2026-06-12",
        note: "Bakery",
      }),
    ]);

    renderExpensesListPage("/expenses?month=2026-06");

    const groceriesButton = await screen.findByRole("button", { name: "Groceries", expanded: true });
    const transportButton = screen.getByRole("button", { name: "Transport", expanded: true });
    const groceriesGroup = groceriesButton.closest("section");
    const transportGroup = transportButton.closest("section");
    const groceriesHeader = groceriesGroup?.firstElementChild;
    const transportHeader = transportGroup?.firstElementChild;

    expect(groceriesGroup).not.toBeNull();
    expect(transportGroup).not.toBeNull();
    expect(groceriesHeader).not.toBeNull();
    expect(transportHeader).not.toBeNull();
    expect(
      within(groceriesHeader as HTMLElement).getAllByText((_, element) => element?.textContent === "19,50 €")
    ).not.toHaveLength(0);
    expect(
      within(transportHeader as HTMLElement).getAllByText((_, element) => element?.textContent === "21,00 €")
    ).not.toHaveLength(0);
    expect(within(groceriesGroup!).getByText("Market")).toBeInTheDocument();
    expect(within(groceriesGroup!).getByText("Bakery")).toBeInTheDocument();
    expect(within(transportGroup!).getByText("Train")).toBeInTheDocument();

    const totals = screen.getAllByText((_, element) => element?.textContent?.replace(/\D/g, "") === "4050");
    expect(totals.length).toBeGreaterThan(0);
  });

  it.each([
    { actual: 50000, budget: 100000, actualWidth: "50%", budgetWidth: "100%" },
    { actual: 100000, budget: 100000, actualWidth: "100%", budgetWidth: "100%" },
    { actual: 125000, budget: 100000, actualWidth: "100%", budgetWidth: "80%" },
  ])(
    "renders budget comparison widths for actual $actual and budget $budget",
    async ({ actual, actualWidth, budget, budgetWidth }) => {
      mockedGetMonthlyBudgetCents.mockResolvedValueOnce(budget);
      mockedListExpensesForMonth.mockResolvedValueOnce([
        expense({ id: "one", amountCents: actual, note: "Market" }),
      ]);

      renderExpensesListPage("/expenses?month=2026-06");

      expect(await screen.findByRole("img", { name: /monthly budget/i })).toBeInTheDocument();
      expect(screen.getByTestId("budget-bar")).toHaveStyle({ width: budgetWidth });
      expect(screen.getByTestId("actual-bar")).toHaveStyle({ width: actualWidth });
    }
  );

  it("uses an accessible chart label that reports over-budget spending", async () => {
    mockedGetMonthlyBudgetCents.mockResolvedValueOnce(100000);
    mockedListExpensesForMonth.mockResolvedValueOnce([
      expense({ id: "one", amountCents: 125000, note: "Market" }),
    ]);

    renderExpensesListPage("/expenses?month=2026-06");

    expect(await screen.findByRole("img", {
      name: "Monthly budget 1.000,00 €. Actual spending 1.250,00 €. Spending is over budget.",
    })).toBeInTheDocument();
  });

  it("shows only the budget label above the comparison bar", async () => {
    mockedGetMonthlyBudgetCents.mockResolvedValueOnce(100000);
    mockedListExpensesForMonth.mockResolvedValueOnce([
      expense({ id: "one", amountCents: 50000, note: "Market" }),
    ]);

    renderExpensesListPage("/expenses?month=2026-06");

    const chart = await screen.findByRole("img", { name: /monthly budget/i });

    expect(within(chart).getByText((_, element) => element?.textContent?.startsWith("Budget:") ?? false)).toBeInTheDocument();
    expect(within(chart).queryByText((_, element) => element?.textContent?.startsWith("Actual:") ?? false)).not.toBeInTheDocument();
    expect(screen.getByTestId("budget-bar")).toHaveClass("budget-target-bar");
    expect(screen.getByTestId("budget-bar").parentElement).toHaveClass("mt-[7px]");
    expect(screen.getByTestId("budget-bar").parentElement).toHaveClass("h-[22px]");
  });

  it("keeps the total first on mobile and applies the desktop chart gap", async () => {
    mockedGetMonthlyBudgetCents.mockResolvedValueOnce(100000);
    mockedListExpensesForMonth.mockResolvedValueOnce([
      expense({ id: "one", amountCents: 50000, note: "Market" }),
    ]);

    renderExpensesListPage("/expenses?month=2026-06");

    const chart = await screen.findByRole("img", { name: /monthly budget/i });
    const totalBlock = screen.getByText("Month total").closest("div");
    const monthTotalSection = chart.parentElement;

    expect(totalBlock).not.toBeNull();
    expect(monthTotalSection).toHaveClass("items-stretch");
    expect(monthTotalSection).toHaveClass("sm:items-start");
    expect(monthTotalSection).toHaveClass("sm:gap-5");
    expect(totalBlock!).toHaveClass("sm:order-last");
    expect(monthTotalSection?.firstElementChild).toBe(totalBlock);
    expect(monthTotalSection?.lastElementChild).toBe(chart);
  });

  it("shows current-month due recurring expenses without changing the month total", async () => {
    mockedListExpensesForMonth.mockResolvedValueOnce([
      expense({ id: "one", amountCents: 1250, note: "Market" }),
    ]);
    mockedListRecurringExpenses.mockResolvedValueOnce([
      recurringExpense({ id: "rent", amountCents: 50000, note: "Rent" }),
    ]);

    renderExpensesListPage("/expenses?month=2026-06");

    expect(await screen.findByRole("heading", { name: "Recurring expenses" })).toBeInTheDocument();
    expect(screen.getByText("Recurring expenses due for this month. They do not affect totals until added.")).toBeInTheDocument();
    expect(screen.getByText(/Rent/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add expense" })).toBeInTheDocument();

    const totals = screen.getAllByText((_, element) => element?.textContent?.replace(/\D/g, "") === "1250");
    expect(totals.length).toBeGreaterThan(0);
  });

  it("shows future-month due recurring expenses without add actions", async () => {
    mockedListRecurringExpenses.mockResolvedValueOnce([
      recurringExpense({ id: "insurance", recurrence: "yearly", month: 7, note: "Insurance" }),
      recurringExpense({ id: "tax", recurrence: "yearly", month: 8, note: "Tax" }),
    ]);

    renderExpensesListPage("/expenses?month=2026-07");

    expect(await screen.findByText(/Insurance/)).toBeInTheDocument();
    expect(screen.getByText("These recurring expenses can be added when the month arrives.")).toBeInTheDocument();
    expect(screen.queryByText(/Tax/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add expense" })).not.toBeInTheDocument();
  });

  it("does not show recurring expenses for past months", async () => {
    mockedListRecurringExpenses.mockResolvedValueOnce([
      recurringExpense({ id: "rent", note: "Rent" }),
    ]);

    renderExpensesListPage("/expenses?month=2026-05");

    await screen.findByText("No expenses for this month");

    expect(screen.queryByRole("heading", { name: "Recurring expenses" })).not.toBeInTheDocument();
  });

  it("shows current-month planned expenses with edit and add actions without changing the month total", async () => {
    mockedListExpensesForMonth.mockResolvedValueOnce([
      expense({ id: "one", amountCents: 1250, note: "Market" }),
    ]);
    mockedListPlannedExpensesForMonth.mockResolvedValueOnce([
      plannedExpense({ id: "tuition", amountCents: 75000, note: "Tuition" }),
    ]);

    renderExpensesListPage("/expenses?month=2026-06");

    expect(await screen.findByRole("heading", { name: "Planned expenses" })).toBeInTheDocument();
    expect(screen.getByText("Planned expenses due for this month. They do not affect totals until added.")).toBeInTheDocument();
    expect(screen.getByText(/Tuition/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Edit planned expense Groceries" })).toHaveAttribute(
      "href",
      "/planned-expenses/tuition/edit?fromMonth=2026-06"
    );
    expect(screen.getByRole("button", { name: "Add expense" })).toBeInTheDocument();

    const totals = screen.getAllByText((_, element) => element?.textContent?.replace(/\D/g, "") === "1250");
    expect(totals.length).toBeGreaterThan(0);
  });

  it("shows future-month planned expenses without add actions and labels the primary action as planning", async () => {
    mockedListPlannedExpensesForMonth.mockResolvedValueOnce([
      plannedExpense({ id: "trip", plannedMonth: "2026-07", amountCents: 25000, note: "Trip" }),
    ]);

    renderExpensesListPage("/expenses?month=2026-07");

    expect(await screen.findByRole("heading", { name: "Planned expenses" })).toBeInTheDocument();
    expect(screen.getByText("These planned expenses can be added when the month arrives.")).toBeInTheDocument();
    expect(screen.getByText(/Trip/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /plan expense/i })).toHaveAttribute(
      "href",
      "/expenses/new?fromMonth=2026-07"
    );
    expect(screen.queryByRole("button", { name: "Add expense" })).not.toBeInTheDocument();
  });

  it("does not show planned expenses for past months", async () => {
    mockedListPlannedExpensesForMonth.mockResolvedValueOnce([
      plannedExpense({ id: "missed", plannedMonth: "2026-05", note: "Missed" }),
    ]);

    renderExpensesListPage("/expenses?month=2026-05");

    await screen.findByText("No expenses for this month");

    expect(screen.queryByRole("heading", { name: "Planned expenses" })).not.toBeInTheDocument();
    expect(screen.queryByText(/Missed/)).not.toBeInTheDocument();
  });

  it("adds a current-month planned expense as an actual expense and reloads without the planned row", async () => {
    const user = userEvent.setup();
    const planned = plannedExpense({ id: "tuition", amountCents: 75000, note: "Tuition" });

    mockedListPlannedExpensesForMonth.mockResolvedValueOnce([planned]).mockResolvedValueOnce([]);
    mockedListExpensesForMonth.mockResolvedValueOnce([]).mockResolvedValueOnce([
      expense({
        id: "actual-tuition",
        amountCents: 75000,
        note: "Tuition",
      }),
    ]);

    renderExpensesListPage("/expenses?month=2026-06");

    await user.click(await screen.findByRole("button", { name: "Add expense" }));

    await waitFor(() => {
      expect(mockedCreateExpenseFromPlannedExpense).toHaveBeenCalledWith(
        planned,
        expect.objectContaining({
          amountCents: 75000,
          categoryId: "groceries",
          date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
          note: "Tuition",
        })
      );
    });
    expect(mockedCreateExpenseFromPlannedExpense.mock.calls[0]?.[1]).not.toHaveProperty("updatedAt");
    expect(await screen.findByText("Tuition")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Planned expenses" })).not.toBeInTheDocument();
  });

  it("hides recurring expenses already converted for the selected month", async () => {
    mockedListExpensesForMonth.mockResolvedValueOnce([
      expense({
        id: "actual-rent",
        isRecurringExpense: true,
        recurringExpenseId: "rent",
        recurringExpenseMonth: "2026-06",
      }),
    ]);
    mockedListRecurringExpenses.mockResolvedValueOnce([
      recurringExpense({ id: "rent", note: "Rent" }),
    ]);

    renderExpensesListPage("/expenses?month=2026-06");

    await screen.findByText("Recurring expense");

    expect(screen.queryByRole("heading", { name: "Recurring expenses" })).not.toBeInTheDocument();
  });

  it("adds a current-month recurring expense as an actual expense with metadata", async () => {
    const user = userEvent.setup();
    const recurring = recurringExpense({ id: "rent", amountCents: 50000, note: "Rent" });

    mockedListRecurringExpenses.mockResolvedValue([recurring]);
    mockedListExpensesForMonth.mockResolvedValueOnce([]).mockResolvedValueOnce([
      expense({
        id: "actual-rent",
        amountCents: 50000,
        note: "Rent",
        isRecurringExpense: true,
        recurringExpenseId: "rent",
        recurringExpenseMonth: "2026-06",
      }),
    ]);

    renderExpensesListPage("/expenses?month=2026-06");

    await user.click(await screen.findByRole("button", { name: "Add expense" }));

    await waitFor(() => {
      expect(mockedCreateExpenseFromRecurringExpense).toHaveBeenCalledWith(
        recurring,
        expect.objectContaining({
          amountCents: 50000,
          categoryId: "groceries",
          date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
          note: "Rent",
          isRecurringExpense: true,
          recurringExpenseId: "rent",
          recurringExpenseMonth: "2026-06",
        })
      );
    });
    expect(mockedCreateExpenseFromRecurringExpense.mock.calls[0]?.[1]).not.toHaveProperty("updatedAt");
    expect(await screen.findByText("Recurring expense")).toBeInTheDocument();
  });

  it("shows a recoverable error when adding a recurring expense fails", async () => {
    const user = userEvent.setup();

    mockedCreateExpenseFromRecurringExpense.mockRejectedValueOnce(new Error("duplicate"));
    mockedListRecurringExpenses.mockResolvedValueOnce([
      recurringExpense({ id: "rent", note: "Rent" }),
    ]);

    renderExpensesListPage("/expenses?month=2026-06");

    await user.click(await screen.findByRole("button", { name: "Add expense" }));

    expect(await screen.findByText("This recurring expense could not be added. Try again.")).toBeInTheDocument();
    expect(screen.getByText(/Rent/)).toBeInTheDocument();
  });

  it("orders expenses inside each group by date descending and renders each expense once", async () => {
    mockedListExpensesForMonth.mockResolvedValueOnce([
      expense({
        id: "older",
        amountCents: 1250,
        categoryId: "groceries",
        date: "2026-06-10",
        note: "Older groceries",
      }),
      expense({
        id: "transport",
        amountCents: 2100,
        categoryId: "transport",
        date: "2026-06-13",
        note: "Bus",
      }),
      expense({
        id: "newer",
        amountCents: 700,
        categoryId: "groceries",
        date: "2026-06-12",
        note: "Newer groceries",
      }),
    ]);

    renderExpensesListPage("/expenses?month=2026-06");

    const groceriesButton = await screen.findByRole("button", { name: "Groceries", expanded: true });
    const groceriesGroup = groceriesButton.closest("section");
    expect(groceriesGroup).not.toBeNull();

    const groceryDates = within(groceriesGroup!).getAllByText(/Wednesday|Friday/).map((element) => element.textContent);
    expect(groceryDates).toEqual(["Friday 12", "Wednesday 10"]);
    expect(screen.getAllByText("Older groceries")).toHaveLength(1);
    expect(screen.getAllByText("Newer groceries")).toHaveLength(1);
    expect(screen.getAllByText("Bus")).toHaveLength(1);
  });

  it("shows localized day labels without raw ISO dates for non-recurring expenses", async () => {
    mockedListExpensesForMonth.mockResolvedValueOnce([
      expense({
        id: "one",
        amountCents: 1250,
        categoryId: "groceries",
        date: "2026-06-17",
        note: "Market",
      }),
    ]);

    renderExpensesListPage("/expenses?month=2026-06");

    expect(await screen.findByText("Wednesday 17")).toBeInTheDocument();
    expect(screen.queryByText("2026-06-17")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "June 2026" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /edit expense groceries on Wednesday 17/i })).toHaveAttribute(
      "href",
      "/expenses/one/edit?fromMonth=2026-06"
    );
  });

  it("localizes non-recurring expense day labels in Italian", async () => {
    await i18n.changeLanguage("it");
    mockedListExpensesForMonth.mockResolvedValueOnce([
      expense({
        id: "one",
        amountCents: 1250,
        categoryId: "groceries",
        date: "2026-06-17",
        note: "Market",
      }),
    ]);

    renderExpensesListPage("/expenses?month=2026-06");

    expect(await screen.findByText("mercoledì 17")).toBeInTheDocument();
    expect(screen.queryByText("2026-06-17")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "giugno 2026" })).toBeInTheDocument();
  });

  it("collapses and expands category groups", async () => {
    const user = userEvent.setup();
    mockedListExpensesForMonth.mockResolvedValueOnce([
      expense({
        id: "one",
        amountCents: 1250,
        categoryId: "groceries",
        date: "2026-06-10",
        note: "Market",
      }),
      expense({
        id: "two",
        amountCents: 2100,
        categoryId: "transport",
        date: "2026-06-11",
        note: "Train",
      }),
    ]);

    renderExpensesListPage("/expenses?month=2026-06");

    const groceriesButton = await screen.findByRole("button", { name: "Groceries", expanded: true });
    expect(screen.getByText("Market")).toBeInTheDocument();
    expect(screen.getByText("Train")).toBeInTheDocument();

    await user.click(groceriesButton);

    expect(screen.getByRole("button", { name: "Groceries", expanded: false })).toBeInTheDocument();
    expect(screen.queryByText("Market")).not.toBeInTheDocument();
    expect(screen.getByText("Train")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Groceries", expanded: false }));

    expect(screen.getByRole("button", { name: "Groceries", expanded: true })).toBeInTheDocument();
    expect(screen.getByText("Market")).toBeInTheDocument();
  });

  it("persists collapsed and expanded category group state", async () => {
    const user = userEvent.setup();
    mockedListExpensesForMonth.mockResolvedValueOnce([
      expense({
        id: "one",
        categoryId: "groceries",
        note: "Market",
      }),
    ]);

    renderExpensesListPage("/expenses?month=2026-06");

    const groceriesButton = await screen.findByRole("button", { name: "Groceries", expanded: true });

    await user.click(groceriesButton);
    await waitFor(() => {
      expect(mockedUpdateCategoryExpenseGroupCollapsed).toHaveBeenCalledWith("groceries", true);
    });

    await user.click(screen.getByRole("button", { name: "Groceries", expanded: false }));
    await waitFor(() => {
      expect(mockedUpdateCategoryExpenseGroupCollapsed).toHaveBeenCalledWith("groceries", false);
    });
  });

  it("restores persisted collapsed category group state", async () => {
    mockedListCategories.mockResolvedValueOnce([
      category({ id: "groceries", label: "Groceries", isExpenseGroupCollapsed: true }),
    ]);
    mockedListExpensesForMonth.mockResolvedValueOnce([
      expense({
        id: "one",
        categoryId: "groceries",
        note: "Market",
      }),
    ]);

    renderExpensesListPage("/expenses?month=2026-06");

    expect(await screen.findByRole("button", { name: "Groceries", expanded: false })).toBeInTheDocument();
    expect(screen.queryByText("Market")).not.toBeInTheDocument();
  });

  it("treats category records without collapsed state as expanded", async () => {
    mockedListCategories.mockResolvedValueOnce([
      category({ id: "groceries", label: "Groceries", isExpenseGroupCollapsed: undefined }),
    ]);
    mockedListExpensesForMonth.mockResolvedValueOnce([
      expense({
        id: "one",
        categoryId: "groceries",
        note: "Market",
      }),
    ]);

    renderExpensesListPage("/expenses?month=2026-06");

    expect(await screen.findByRole("button", { name: "Groceries", expanded: true })).toBeInTheDocument();
    expect(screen.getByText("Market")).toBeInTheDocument();
  });

  it("shows renamed and hidden category labels from persisted categories", async () => {
    mockedListCategories.mockResolvedValueOnce([
      category({ id: "groceries", label: "Market", isHidden: true }),
    ]);
    mockedListExpensesForMonth.mockResolvedValueOnce([
      expense({ id: "one", categoryId: "groceries" }),
    ]);

    renderExpensesListPage("/expenses?month=2026-06");

    expect(await screen.findByText("Market")).toBeInTheDocument();
  });

  it("shows Unknown when an expense category is missing", async () => {
    mockedListCategories.mockResolvedValueOnce([]);
    mockedListExpensesForMonth.mockResolvedValueOnce([
      expense({ id: "one", categoryId: "missing" }),
    ]);

    renderExpensesListPage("/expenses?month=2026-06");

    expect(await screen.findByText("Unknown")).toBeInTheDocument();
  });

  it("updates the route query string when navigating months", async () => {
    const user = userEvent.setup();
    mockedListExpensesForMonth.mockResolvedValue([]);

    renderExpensesListPage("/expenses?month=2026-01");

    await screen.findByText("No expenses for this month");

    await user.click(screen.getByRole("button", { name: "Previous month" }));
    expect(screen.getByLabelText("current location")).toHaveTextContent("/expenses?month=2025-12");

    await user.click(screen.getByRole("button", { name: "Next month" }));
    expect(screen.getByLabelText("current location")).toHaveTextContent("/expenses?month=2026-01");
  });

  it("links to add an expense with the selected month", () => {
    renderExpensesListPage("/expenses?month=2026-06");

    expect(screen.getByRole("link", { name: /add expense/i })).toHaveAttribute(
      "href",
      "/expenses/new?fromMonth=2026-06"
    );
  });

  it("shows edit actions for listed expenses without presenting per-row delete", async () => {
    mockedListExpensesForMonth.mockResolvedValueOnce([
      expense({
        id: "one",
        amountCents: 1250,
        categoryId: "groceries",
        date: "2026-06-10",
      }),
    ]);

    renderExpensesListPage("/expenses?month=2026-06");

    expect(await screen.findByRole("link", { name: /edit expense groceries on Wednesday 10/i })).toHaveAttribute(
      "href",
      "/expenses/one/edit?fromMonth=2026-06"
    );
    expect(screen.queryByRole("button", { name: /delete expense/i })).not.toBeInTheDocument();
  });

  it("shows recurring-generated expense dates with recurring badges", async () => {
    mockedListExpensesForMonth.mockResolvedValueOnce([
      expense({
        id: "one",
        date: "2026-06-10",
        isRecurringExpense: true,
        recurringExpenseId: "rent",
        recurringExpenseMonth: "2026-06",
      }),
    ]);

    renderExpensesListPage("/expenses?month=2026-06");

    expect(await screen.findByText("Wednesday 10")).toBeInTheDocument();
    expect(screen.getByText("Recurring expense")).toBeInTheDocument();
    expect(screen.queryByText("2026-06-10")).not.toBeInTheDocument();
  });

  it("calls persistence with the selected month range", async () => {
    renderExpensesListPage("/expenses?month=2026-12");

    await waitFor(() => {
      expect(mockedListExpensesForMonth).toHaveBeenCalledWith("2026-12-01", "2027-01-01");
    });
  });
});

function category(overrides: Partial<Category>): Category {
  return {
    id: "category-id",
    label: "Category",
    isHidden: false,
    createdAt: "2026-06-10T10:00:00.000Z",
    updatedAt: "2026-06-10T10:00:00.000Z",
    ...overrides,
  };
}
