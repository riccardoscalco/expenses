import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { predefinedCategories } from "../lib/categories";
import {
  createExpenseFromPlannedExpense,
  createExpenseFromRecurringExpense,
  deleteExpense,
  getExpense,
  getLastBackupDownloadedAt,
  getMonthlyBudgetCents,
  listCategories,
  listExpensesForMonth,
  listPlannedExpensesForMonth,
  listRecurringExpenses,
  saveLastBackupDownloadedAt,
  updateExpense,
} from "../lib/db";
import type { Category, Expense } from "../types";
import { EditExpensePage } from "./EditExpensePage";
import { ExpensesListPage } from "./ExpensesListPage";

const dateMocks = vi.hoisted(() => ({
  isValidIsoDate: vi.fn((value: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return false;
    }

    const parsed = new Date(`${value}T00:00:00`);
    const year = parsed.getFullYear();
    const month = String(parsed.getMonth() + 1).padStart(2, "0");
    const day = String(parsed.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}` === value;
  }),
}));

vi.mock("../lib/db", () => ({
  createExpenseFromPlannedExpense: vi.fn(),
  createExpenseFromRecurringExpense: vi.fn(),
  deleteExpense: vi.fn(),
  getExpense: vi.fn(),
  getLastBackupDownloadedAt: vi.fn(),
  getMonthlyBudgetCents: vi.fn(),
  listCategories: vi.fn(),
  listExpensesForMonth: vi.fn(),
  listPlannedExpensesForMonth: vi.fn(),
  listRecurringExpenses: vi.fn(),
  saveLastBackupDownloadedAt: vi.fn(),
  updateExpense: vi.fn(),
  updateCategoryExpenseGroupCollapsed: vi.fn(),
}));

vi.mock("../lib/date", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/date")>();

  return {
    ...actual,
    currentMonthLastIsoDate: () => "2026-06-30",
    isValidIsoDate: dateMocks.isValidIsoDate,
  };
});

const mockedGetExpense = vi.mocked(getExpense);
const mockedCreateExpenseFromPlannedExpense = vi.mocked(createExpenseFromPlannedExpense);
const mockedCreateExpenseFromRecurringExpense = vi.mocked(createExpenseFromRecurringExpense);
const mockedGetLastBackupDownloadedAt = vi.mocked(getLastBackupDownloadedAt);
const mockedGetMonthlyBudgetCents = vi.mocked(getMonthlyBudgetCents);
const mockedListCategories = vi.mocked(listCategories);
const mockedListExpensesForMonth = vi.mocked(listExpensesForMonth);
const mockedListPlannedExpensesForMonth = vi.mocked(listPlannedExpensesForMonth);
const mockedListRecurringExpenses = vi.mocked(listRecurringExpenses);
const mockedSaveLastBackupDownloadedAt = vi.mocked(saveLastBackupDownloadedAt);
const mockedUpdateExpense = vi.mocked(updateExpense);
const mockedDeleteExpense = vi.mocked(deleteExpense);

function LocationProbe() {
  const location = useLocation();
  return <output aria-label="current location">{`${location.pathname}${location.search}`}</output>;
}

function renderEditExpensePage(initialEntry: string) {
  const router = createMemoryRouter(
    [
      { path: "/expenses/:expenseId/edit", element: <EditExpensePage /> },
      { path: "/expenses", element: <LocationProbe /> },
    ],
    { initialEntries: [initialEntry] }
  );

  render(<RouterProvider router={router} />);
}

function renderEditToListFlow(initialEntry: string) {
  const router = createMemoryRouter(
    [
      { path: "/expenses/:expenseId/edit", element: <EditExpensePage /> },
      {
        path: "/expenses",
        element: (
          <>
            <ExpensesListPage />
            <LocationProbe />
          </>
        ),
      },
    ],
    { initialEntries: [initialEntry] }
  );

  render(<RouterProvider router={router} />);
}

function expense(overrides: Partial<Expense> = {}): Expense {
  return {
    id: "expense-id",
    amountCents: 1250,
    categoryId: "groceries",
    date: "2026-06-10",
    note: "Lunch",
    createdAt: "2026-06-10T10:00:00.000Z",
    updatedAt: "2026-06-10T10:00:00.000Z",
    ...overrides,
  };
}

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

describe("EditExpensePage", () => {
  beforeEach(() => {
    dateMocks.isValidIsoDate.mockClear();
    mockedGetExpense.mockResolvedValue(expense());
    mockedCreateExpenseFromPlannedExpense.mockResolvedValue(undefined);
    mockedCreateExpenseFromRecurringExpense.mockResolvedValue(undefined);
    mockedGetLastBackupDownloadedAt.mockResolvedValue(undefined);
    mockedGetMonthlyBudgetCents.mockResolvedValue(undefined);
    mockedListCategories.mockResolvedValue(predefinedCategories);
    mockedListExpensesForMonth.mockResolvedValue([]);
    mockedListPlannedExpensesForMonth.mockResolvedValue([]);
    mockedListRecurringExpenses.mockResolvedValue([]);
    mockedSaveLastBackupDownloadedAt.mockResolvedValue(undefined);
    mockedUpdateExpense.mockResolvedValue(undefined);
    mockedDeleteExpense.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("shows loading before the expense resolves", () => {
    mockedGetExpense.mockReturnValueOnce(new Promise(() => {}));

    renderEditExpensePage("/expenses/expense-id/edit?fromMonth=2026-06");

    expect(screen.getByText("Loading expense...")).toBeInTheDocument();
  });

  it("loads and displays an existing expense", async () => {
    renderEditExpensePage("/expenses/expense-id/edit?fromMonth=2026-06");

    expect(await screen.findByLabelText("Amount")).toHaveValue("12.50");
    expect(screen.getByLabelText("Category")).toHaveValue("groceries");
    expect(screen.getByLabelText("Date")).toHaveValue("2026-06-10");
    expect(screen.getByLabelText("Date")).toHaveAttribute("max", "2026-06-30");
    expect(screen.getByLabelText("Note")).toHaveValue("Lunch");
    expect(screen.getByRole("button", { name: "Delete this expense" })).toBeInTheDocument();
    expect(mockedGetExpense).toHaveBeenCalledWith("expense-id");
  });

  it("includes the current hidden category while editing", async () => {
    mockedGetExpense.mockResolvedValueOnce(expense({ categoryId: "groceries" }));
    mockedListCategories.mockResolvedValueOnce([
      category({ id: "groceries", label: "Groceries", isHidden: true }),
      category({ id: "transport", label: "Transport" }),
    ]);

    renderEditExpensePage("/expenses/expense-id/edit?fromMonth=2026-06");

    expect(await screen.findByRole("option", { name: "Groceries (archived)" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Transport" })).toBeInTheDocument();
  });

  it.each([
    ["/expenses/expense-id/edit", "/expenses"],
    ["/expenses/expense-id/edit?fromMonth=bad", "/expenses"],
    ["/expenses/expense-id/edit?fromMonth=2026-05", "/expenses?month=2026-05"],
  ])("uses the expected cancel link for %s", async (entry, expectedHref) => {
    renderEditExpensePage(entry);

    expect(await screen.findByLabelText("Back to expenses")).toHaveAttribute("href", expectedHref);
  });

  it("does not change the expense when canceling edit", async () => {
    const user = userEvent.setup();
    renderEditExpensePage("/expenses/expense-id/edit?fromMonth=2026-06");

    await user.clear(await screen.findByLabelText("Amount"));
    await user.type(screen.getByLabelText("Amount"), "99");
    await user.click(screen.getByLabelText("Back to expenses"));

    expect(mockedUpdateExpense).not.toHaveBeenCalled();
    expect(screen.getByLabelText("current location")).toHaveTextContent("/expenses?month=2026-06");
  });

  it("saves a valid edit, preserves id and createdAt, and navigates to the edited date month", async () => {
    const user = userEvent.setup();
    const original = expense();
    mockedGetExpense.mockResolvedValueOnce(original);
    renderEditExpensePage("/expenses/expense-id/edit?fromMonth=2026-06");

    await user.clear(await screen.findByLabelText("Amount"));
    await user.type(screen.getByLabelText("Amount"), "20.75");
    fireEvent.change(screen.getByLabelText("Category"), { target: { value: "transport" } });
    await user.clear(screen.getByLabelText("Date"));
    await user.type(screen.getByLabelText("Date"), "2026-05-20");
    await user.clear(screen.getByLabelText("Note"));
    await user.type(screen.getByLabelText("Note"), "  Train  ");
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() => expect(mockedUpdateExpense).toHaveBeenCalledTimes(1));

    expect(mockedUpdateExpense).toHaveBeenCalledWith({
      ...original,
      amountCents: 2075,
      categoryId: "transport",
      date: "2026-05-20",
      note: "Train",
      updatedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
    });
    expect(mockedUpdateExpense.mock.calls[0]?.[0].createdAt).toBe(original.createdAt);
    expect(mockedUpdateExpense.mock.calls[0]?.[0].updatedAt).not.toBe(original.updatedAt);
    expect(screen.getByLabelText("current location")).toHaveTextContent("/expenses?month=2026-05");
  });

  it("rejects invalid edits without updating the expense", async () => {
    const user = userEvent.setup();
    renderEditExpensePage("/expenses/expense-id/edit?fromMonth=2026-06");

    await user.clear(await screen.findByLabelText("Amount"));
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    expect(screen.getByText("Enter an amount.")).toBeInTheDocument();
    expect(mockedUpdateExpense).not.toHaveBeenCalled();
  });

  it("rejects edits that move an expense into a later calendar month", async () => {
    const user = userEvent.setup();
    renderEditExpensePage("/expenses/expense-id/edit?fromMonth=2026-06");

    await user.clear(await screen.findByLabelText("Date"));
    await user.type(screen.getByLabelText("Date"), "2026-07-01");
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    expect(screen.getByText("Choose a date within the current month.")).toBeInTheDocument();
    expect(mockedUpdateExpense).not.toHaveBeenCalled();
  });

  it("shows a save error, re-enables submit, and stays on the page when save fails", async () => {
    const user = userEvent.setup();
    mockedUpdateExpense.mockRejectedValueOnce(new Error("failed"));
    renderEditExpensePage("/expenses/expense-id/edit?fromMonth=2026-06");

    await user.click(await screen.findByRole("button", { name: /save changes/i }));

    expect(await screen.findByText("The expense could not be updated. Try again.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /save changes/i })).toBeEnabled();
    expect(screen.queryByLabelText("current location")).not.toBeInTheDocument();
  });

  it("disables submit while save is pending", async () => {
    const user = userEvent.setup();
    let resolveSave: () => void = () => {};
    mockedUpdateExpense.mockReturnValueOnce(new Promise<void>((resolve) => {
      resolveSave = resolve;
    }));
    renderEditExpensePage("/expenses/expense-id/edit?fromMonth=2026-06");

    await user.click(await screen.findByRole("button", { name: /save changes/i }));

    expect(screen.getByRole("button", { name: /save changes/i })).toBeDisabled();
    resolveSave();
  });

  it("shows a recoverable not-found state for missing expenses", async () => {
    mockedGetExpense.mockResolvedValueOnce(undefined);

    renderEditExpensePage("/expenses/missing/edit?fromMonth=2026-06");

    expect(await screen.findByText("Expense not found")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Return to expenses" })).toHaveAttribute(
      "href",
      "/expenses?month=2026-06"
    );
    expect(mockedUpdateExpense).not.toHaveBeenCalled();
  });

  it("requires confirmation before deleting from the edit experience", async () => {
    const user = userEvent.setup();
    renderEditExpensePage("/expenses/expense-id/edit?fromMonth=2026-06");

    await user.click(await screen.findByRole("button", { name: "Delete this expense" }));

    expect(screen.getByText("This destructive action permanently removes the expense.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete permanently" })).toBeInTheDocument();
    expect(mockedDeleteExpense).not.toHaveBeenCalled();
  });

  it("cancels deletion without changing the expense and stays in edit", async () => {
    const user = userEvent.setup();
    renderEditExpensePage("/expenses/expense-id/edit?fromMonth=2026-06");

    await user.click(await screen.findByRole("button", { name: "Delete this expense" }));
    await user.click(screen.getByRole("button", { name: "Cancel deletion" }));

    expect(screen.queryByRole("button", { name: "Delete permanently" })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Amount")).toHaveValue("12.50");
    expect(screen.queryByLabelText("current location")).not.toBeInTheDocument();
    expect(mockedDeleteExpense).not.toHaveBeenCalled();
  });

  it("deletes an expense and returns to the originating month", async () => {
    const user = userEvent.setup();
    renderEditExpensePage("/expenses/expense-id/edit?fromMonth=2026-06");

    await user.click(await screen.findByRole("button", { name: "Delete this expense" }));
    await user.click(screen.getByRole("button", { name: "Delete permanently" }));

    await waitFor(() => expect(mockedDeleteExpense).toHaveBeenCalledWith("expense-id"));
    expect(screen.getByLabelText("current location")).toHaveTextContent("/expenses?month=2026-06");
  });

  it("shows the monthly list without the deleted expense and with an updated total after delete", async () => {
    const user = userEvent.setup();
    let records = [
      expense({ id: "one", amountCents: 1250, note: "Lunch" }),
      expense({ id: "two", amountCents: 2100, categoryId: "transport", date: "2026-06-11", note: "" }),
    ];
    mockedGetExpense.mockImplementation(async (id) => records.find((record) => record.id === id));
    mockedDeleteExpense.mockImplementation(async (id) => {
      records = records.filter((record) => record.id !== id);
    });
    mockedListExpensesForMonth.mockImplementation(async () => records);

    renderEditToListFlow("/expenses/one/edit?fromMonth=2026-06");

    await user.click(await screen.findByRole("button", { name: "Delete this expense" }));
    await user.click(screen.getByRole("button", { name: "Delete permanently" }));

    await waitFor(() => expect(mockedDeleteExpense).toHaveBeenCalledWith("one"));
    expect(await screen.findByText("Transport")).toBeInTheDocument();
    expect(screen.queryByText("Lunch")).not.toBeInTheDocument();

    const totals = screen.getAllByText((_, element) => element?.textContent?.replace(/\D/g, "") === "2100");
    expect(totals.length).toBeGreaterThan(0);
  });

  it("falls back to the expenses list after delete when the originating month is unknown", async () => {
    const user = userEvent.setup();
    renderEditExpensePage("/expenses/expense-id/edit?fromMonth=bad");

    await user.click(await screen.findByRole("button", { name: "Delete this expense" }));
    await user.click(screen.getByRole("button", { name: "Delete permanently" }));

    await waitFor(() => expect(mockedDeleteExpense).toHaveBeenCalledWith("expense-id"));
    expect(screen.getByLabelText("current location")).toHaveTextContent("/expenses");
  });

  it("shows a delete error, leaves the expense loaded, and allows retry when deletion fails", async () => {
    const user = userEvent.setup();
    mockedDeleteExpense.mockRejectedValueOnce(new Error("failed"));
    renderEditExpensePage("/expenses/expense-id/edit?fromMonth=2026-06");

    await user.click(await screen.findByRole("button", { name: "Delete this expense" }));
    await user.click(screen.getByRole("button", { name: "Delete permanently" }));

    expect(await screen.findByText("The expense could not be deleted. Try again.")).toBeInTheDocument();
    expect(screen.getByLabelText("Amount")).toHaveValue("12.50");
    expect(screen.getByRole("button", { name: "Delete permanently" })).toBeEnabled();
    expect(screen.queryByLabelText("current location")).not.toBeInTheDocument();
  });

  it("disables destructive controls while confirmed deletion is pending", async () => {
    const user = userEvent.setup();
    let resolveDelete: () => void = () => {};
    mockedDeleteExpense.mockReturnValueOnce(new Promise<void>((resolve) => {
      resolveDelete = resolve;
    }));
    renderEditExpensePage("/expenses/expense-id/edit?fromMonth=2026-06");

    await user.click(await screen.findByRole("button", { name: "Delete this expense" }));
    await user.click(screen.getByRole("button", { name: "Delete permanently" }));

    expect(screen.getByRole("button", { name: "Deleting..." })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel deletion" })).toBeDisabled();
    resolveDelete();
  });
});
