import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { listExpensesForMonth } from "../lib/db";
import type { Expense } from "../types";
import { ExpensesListPage } from "./ExpensesListPage";

vi.mock("../lib/db", () => ({
  listExpensesForMonth: vi.fn(),
}));

vi.mock("../lib/date", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/date")>();

  return {
    ...actual,
    currentMonthKey: () => "2026-06",
  };
});

const mockedListExpensesForMonth = vi.mocked(listExpensesForMonth);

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
    mockedListExpensesForMonth.mockResolvedValue([]);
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

  it("shows populated expenses and the month total", async () => {
    mockedListExpensesForMonth.mockResolvedValueOnce([
      expense({
        id: "one",
        amountCents: 1250,
        categoryId: "groceries",
        date: "2026-06-10",
        note: "Lunch",
      }),
      expense({
        id: "two",
        amountCents: 2100,
        categoryId: "transport",
        date: "2026-06-11",
        note: "",
      }),
    ]);

    renderExpensesListPage("/expenses?month=2026-06");

    expect(await screen.findByText("Groceries")).toBeInTheDocument();
    expect(screen.getByText("Transport")).toBeInTheDocument();
    expect(screen.getByText("2026-06-10")).toBeInTheDocument();
    expect(screen.getByText("2026-06-11")).toBeInTheDocument();
    expect(screen.getByText("Lunch")).toBeInTheDocument();
    expect(screen.queryByText("Optional context")).not.toBeInTheDocument();

    const totals = screen.getAllByText((_, element) => element?.textContent?.replace(/\D/g, "") === "3350");
    expect(totals.length).toBeGreaterThan(0);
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
