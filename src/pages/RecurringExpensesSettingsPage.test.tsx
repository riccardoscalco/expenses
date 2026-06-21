import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { predefinedCategories } from "../lib/categories";
import {
  createRecurringExpense,
  deleteRecurringExpense,
  listCategories,
  listRecurringExpenses,
  updateRecurringExpense,
} from "../lib/db";
import type { Category, RecurringExpense } from "../types";
import { RecurringExpensesSettingsPage } from "./RecurringExpensesSettingsPage";

vi.mock("../lib/db", () => ({
  createRecurringExpense: vi.fn(),
  deleteRecurringExpense: vi.fn(),
  listCategories: vi.fn(),
  listRecurringExpenses: vi.fn(),
  updateRecurringExpense: vi.fn(),
}));

vi.mock("../lib/id", () => ({
  createId: () => "generated-recurring-expense-id",
}));

const mockedCreateRecurringExpense = vi.mocked(createRecurringExpense);
const mockedDeleteRecurringExpense = vi.mocked(deleteRecurringExpense);
const mockedListCategories = vi.mocked(listCategories);
const mockedListRecurringExpenses = vi.mocked(listRecurringExpenses);
const mockedUpdateRecurringExpense = vi.mocked(updateRecurringExpense);

function renderRecurringExpensesSettingsPage() {
  const router = createMemoryRouter(
    [{ path: "/settings/recurring-expenses", element: <RecurringExpensesSettingsPage /> }],
    { initialEntries: ["/settings/recurring-expenses"] }
  );

  render(<RouterProvider router={router} />);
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

describe("RecurringExpensesSettingsPage", () => {
  beforeEach(() => {
    mockedCreateRecurringExpense.mockResolvedValue(undefined);
    mockedDeleteRecurringExpense.mockResolvedValue(undefined);
    mockedListCategories.mockResolvedValue(predefinedCategories);
    mockedListRecurringExpenses.mockResolvedValue([]);
    mockedUpdateRecurringExpense.mockResolvedValue(undefined);
    vi.spyOn(window, "confirm").mockReturnValue(true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it("creates a monthly recurring expense", async () => {
    const user = userEvent.setup();
    renderRecurringExpensesSettingsPage();

    await user.type(await screen.findByLabelText("Amount"), "50.00");
    await user.selectOptions(screen.getByLabelText("Category"), "groceries");
    await user.type(screen.getByLabelText("Note"), "Rent");
    await user.click(screen.getByRole("button", { name: "Add recurring expense" }));

    await waitFor(() => expect(mockedCreateRecurringExpense).toHaveBeenCalledTimes(1));
    expect(mockedCreateRecurringExpense).toHaveBeenCalledWith({
      id: "generated-recurring-expense-id",
      amountCents: 5000,
      categoryId: "groceries",
      note: "Rent",
      recurrence: "monthly",
      month: undefined,
      createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      updatedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
    });
  });

  it("creates a yearly recurring expense with a valid month", async () => {
    const user = userEvent.setup();
    renderRecurringExpensesSettingsPage();

    await user.type(await screen.findByLabelText("Amount"), "120.00");
    await user.selectOptions(screen.getByLabelText("Category"), "home");
    await user.selectOptions(screen.getByLabelText("Recurrence"), "yearly");
    await user.selectOptions(screen.getByLabelText("Month"), "7");
    await user.click(screen.getByRole("button", { name: "Add recurring expense" }));

    await waitFor(() =>
      expect(mockedCreateRecurringExpense).toHaveBeenCalledWith(
        expect.objectContaining({
          amountCents: 12000,
          categoryId: "home",
          recurrence: "yearly",
          month: 7,
        })
      )
    );
  });

  it("rejects yearly recurrence without a month", async () => {
    const user = userEvent.setup();
    renderRecurringExpensesSettingsPage();

    await user.type(await screen.findByLabelText("Amount"), "120.00");
    await user.selectOptions(screen.getByLabelText("Category"), "home");
    await user.selectOptions(screen.getByLabelText("Recurrence"), "yearly");
    await user.click(screen.getByRole("button", { name: "Add recurring expense" }));

    expect(screen.getByText("Choose a month.")).toBeInTheDocument();
    expect(mockedCreateRecurringExpense).not.toHaveBeenCalled();
  });

  it("rejects invalid amounts", async () => {
    const user = userEvent.setup();
    renderRecurringExpensesSettingsPage();

    await user.type(await screen.findByLabelText("Amount"), "0");
    await user.click(screen.getByRole("button", { name: "Add recurring expense" }));

    expect(screen.getByText("Enter a valid amount greater than zero.")).toBeInTheDocument();
    expect(mockedCreateRecurringExpense).not.toHaveBeenCalled();
  });

  it("does not offer archived categories when creating recurring expenses", async () => {
    mockedListCategories.mockResolvedValueOnce([
      category({ id: "groceries", label: "Groceries" }),
      category({ id: "transport", label: "Transport", isHidden: true }),
    ]);

    renderRecurringExpensesSettingsPage();

    expect(await screen.findByRole("option", { name: "Groceries" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Transport (archived)" })).not.toBeInTheDocument();
  });

  it("offers only the current archived category while editing a matching recurring expense", async () => {
    const user = userEvent.setup();
    mockedListCategories.mockResolvedValueOnce([
      category({ id: "groceries", label: "Groceries" }),
      category({ id: "transport", label: "Transport", isHidden: true }),
      category({ id: "school", label: "School", isHidden: true }),
    ]);
    mockedListRecurringExpenses.mockResolvedValueOnce([
      recurringExpense({ id: "bus-pass", categoryId: "transport", note: "Bus pass" }),
    ]);

    renderRecurringExpensesSettingsPage();

    await user.click(await screen.findByRole("button", { name: "Edit" }));

    expect(screen.getByRole("option", { name: "Groceries" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Transport (archived)" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "School (archived)" })).not.toBeInTheDocument();
  });

  it("renders existing recurring expenses", async () => {
    mockedListRecurringExpenses.mockResolvedValueOnce([
      recurringExpense({ id: "rent", amountCents: 50000, note: "Rent" }),
      recurringExpense({ id: "insurance", recurrence: "yearly", month: 7, note: "Insurance" }),
    ]);

    renderRecurringExpensesSettingsPage();

    const listHeading = await screen.findByRole("heading", { name: "Saved recurring expenses" });
    const listSection = listHeading.closest("section");

    expect(listSection).not.toBeNull();
    expect(within(listSection!).getByText("Rent")).toBeInTheDocument();
    expect(within(listSection!).getByText("Insurance")).toBeInTheDocument();
    expect(within(listSection!).getByText(/Yearly in July/)).toBeInTheDocument();
  });

  it("edits an existing recurring expense", async () => {
    const user = userEvent.setup();
    mockedListRecurringExpenses.mockResolvedValueOnce([
      recurringExpense({ id: "rent", amountCents: 50000, note: "Rent" }),
    ]);

    renderRecurringExpensesSettingsPage();

    await user.click(await screen.findByRole("button", { name: "Edit" }));
    await user.clear(screen.getByLabelText("Amount"));
    await user.type(screen.getByLabelText("Amount"), "60.00");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(mockedUpdateRecurringExpense).toHaveBeenCalledWith(
        expect.objectContaining({
          id: "rent",
          amountCents: 6000,
          note: "Rent",
          createdAt: "2026-06-10T10:00:00.000Z",
          updatedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
        })
      )
    );
  });

  it("deletes an existing recurring expense after confirmation", async () => {
    const user = userEvent.setup();
    mockedListRecurringExpenses.mockResolvedValueOnce([
      recurringExpense({ id: "rent", note: "Rent" }),
    ]);

    renderRecurringExpensesSettingsPage();

    await user.click(await screen.findByRole("button", { name: "Delete" }));

    expect(window.confirm).toHaveBeenCalledWith("Delete this recurring expense?");
    await waitFor(() => expect(mockedDeleteRecurringExpense).toHaveBeenCalledWith("rent"));
  });

  it("does not delete when confirmation is rejected", async () => {
    const user = userEvent.setup();
    vi.mocked(window.confirm).mockReturnValueOnce(false);
    mockedListRecurringExpenses.mockResolvedValueOnce([
      recurringExpense({ id: "rent", note: "Rent" }),
    ]);

    renderRecurringExpensesSettingsPage();

    await user.click(await screen.findByRole("button", { name: "Delete" }));

    expect(mockedDeleteRecurringExpense).not.toHaveBeenCalled();
  });
});
