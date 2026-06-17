import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { predefinedCategories } from "../lib/categories";
import { listCategories, listExpensesForMonth, updateCategoryExpenseGroupCollapsed } from "../lib/db";
import type { Category, Expense } from "../types";
import { ExpensesListPage } from "./ExpensesListPage";

vi.mock("../lib/db", () => ({
  listCategories: vi.fn(),
  listExpensesForMonth: vi.fn(),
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
const mockedListExpensesForMonth = vi.mocked(listExpensesForMonth);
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

describe("ExpensesListPage", () => {
  beforeEach(() => {
    mockedListCategories.mockResolvedValue(predefinedCategories);
    mockedListExpensesForMonth.mockResolvedValue([]);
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

    expect(groceriesGroup).not.toBeNull();
    expect(transportGroup).not.toBeNull();
    expect(
      within(groceriesGroup!).getByText(
        (_, element) =>
          Boolean(
            element?.textContent?.startsWith("Category subtotal:") &&
              element.textContent.replace(/\D/g, "") === "1950"
          )
      )
    ).toBeInTheDocument();
    expect(
      within(transportGroup!).getByText(
        (_, element) =>
          Boolean(
            element?.textContent?.startsWith("Category subtotal:") &&
              element.textContent.replace(/\D/g, "") === "2100"
          )
      )
    ).toBeInTheDocument();
    expect(within(groceriesGroup!).getByText("Market")).toBeInTheDocument();
    expect(within(groceriesGroup!).getByText("Bakery")).toBeInTheDocument();
    expect(within(transportGroup!).getByText("Train")).toBeInTheDocument();

    const totals = screen.getAllByText((_, element) => element?.textContent?.replace(/\D/g, "") === "4050");
    expect(totals.length).toBeGreaterThan(0);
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

    const groceryDates = within(groceriesGroup!).getAllByText(/2026-06-/).map((element) => element.textContent);
    expect(groceryDates).toEqual(["2026-06-12", "2026-06-10"]);
    expect(screen.getAllByText("Older groceries")).toHaveLength(1);
    expect(screen.getAllByText("Newer groceries")).toHaveLength(1);
    expect(screen.getAllByText("Bus")).toHaveLength(1);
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

    expect(await screen.findByRole("link", { name: /edit expense groceries on 2026-06-10/i })).toHaveAttribute(
      "href",
      "/expenses/one/edit?fromMonth=2026-06"
    );
    expect(screen.queryByRole("button", { name: /delete expense/i })).not.toBeInTheDocument();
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
