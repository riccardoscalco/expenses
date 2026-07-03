import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { predefinedCategories } from "../lib/categories";
import {
  deletePlannedExpense,
  getPlannedExpense,
  listCategories,
  updatePlannedExpense,
} from "../lib/db";
import type { Category, PlannedExpense } from "../types";
import { EditPlannedExpensePage } from "./EditPlannedExpensePage";

vi.mock("../lib/db", () => ({
  deletePlannedExpense: vi.fn(),
  getPlannedExpense: vi.fn(),
  listCategories: vi.fn(),
  updatePlannedExpense: vi.fn(),
}));

const mockedDeletePlannedExpense = vi.mocked(deletePlannedExpense);
const mockedGetPlannedExpense = vi.mocked(getPlannedExpense);
const mockedListCategories = vi.mocked(listCategories);
const mockedUpdatePlannedExpense = vi.mocked(updatePlannedExpense);

function LocationProbe() {
  const location = useLocation();
  return <output aria-label="current location">{`${location.pathname}${location.search}`}</output>;
}

function renderEditPlannedExpensePage(initialEntry: string) {
  const router = createMemoryRouter(
    [
      { path: "/planned-expenses/:plannedExpenseId/edit", element: <EditPlannedExpensePage /> },
      { path: "/expenses", element: <LocationProbe /> },
    ],
    { initialEntries: [initialEntry] }
  );

  render(<RouterProvider router={router} />);
}

function plannedExpense(overrides: Partial<PlannedExpense> = {}): PlannedExpense {
  return {
    id: "planned-expense-id",
    amountCents: 1250,
    categoryId: "groceries",
    plannedMonth: "2026-07",
    note: "Camp",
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

describe("EditPlannedExpensePage", () => {
  beforeEach(() => {
    mockedDeletePlannedExpense.mockResolvedValue(undefined);
    mockedGetPlannedExpense.mockResolvedValue(plannedExpense());
    mockedListCategories.mockResolvedValue(predefinedCategories);
    mockedUpdatePlannedExpense.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("shows loading before the planned expense resolves", () => {
    mockedGetPlannedExpense.mockReturnValueOnce(new Promise(() => {}));

    renderEditPlannedExpensePage("/planned-expenses/planned-expense-id/edit?fromMonth=2026-07");

    expect(screen.getByText("Loading expense...")).toBeInTheDocument();
  });

  it("loads and displays an existing planned expense without a date field", async () => {
    renderEditPlannedExpensePage("/planned-expenses/planned-expense-id/edit?fromMonth=2026-07");

    expect(await screen.findByLabelText("Amount")).toHaveValue("12.50");
    expect(screen.getByLabelText("Category")).toHaveValue("groceries");
    expect(screen.getByLabelText("Note")).toHaveValue("Camp");
    expect(screen.queryByLabelText("Date")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete this planned expense" })).toBeInTheDocument();
    expect(mockedGetPlannedExpense).toHaveBeenCalledWith("planned-expense-id");
  });

  it("includes the current hidden category while editing", async () => {
    mockedGetPlannedExpense.mockResolvedValueOnce(plannedExpense({ categoryId: "groceries" }));
    mockedListCategories.mockResolvedValueOnce([
      category({ id: "groceries", label: "Groceries", isHidden: true }),
      category({ id: "transport", label: "Transport" }),
    ]);

    renderEditPlannedExpensePage("/planned-expenses/planned-expense-id/edit?fromMonth=2026-07");

    expect(await screen.findByRole("option", { name: "Groceries (archived)" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Transport" })).toBeInTheDocument();
  });

  it.each([
    ["/planned-expenses/planned-expense-id/edit", "/expenses"],
    ["/planned-expenses/planned-expense-id/edit?fromMonth=bad", "/expenses"],
    ["/planned-expenses/planned-expense-id/edit?fromMonth=2026-07", "/expenses?month=2026-07"],
  ])("uses the expected back link for %s", async (entry, expectedHref) => {
    renderEditPlannedExpensePage(entry);

    expect(await screen.findByLabelText("Back to expenses")).toHaveAttribute("href", expectedHref);
  });

  it("does not change the planned expense when canceling edit", async () => {
    const user = userEvent.setup();
    renderEditPlannedExpensePage("/planned-expenses/planned-expense-id/edit?fromMonth=2026-07");

    await user.clear(await screen.findByLabelText("Amount"));
    await user.type(screen.getByLabelText("Amount"), "99");
    await user.click(screen.getByLabelText("Back to expenses"));

    expect(mockedUpdatePlannedExpense).not.toHaveBeenCalled();
    expect(screen.getByLabelText("current location")).toHaveTextContent("/expenses?month=2026-07");
  });

  it("saves a valid edit, preserves id and createdAt, and navigates to the planned month", async () => {
    const user = userEvent.setup();
    const original = plannedExpense();

    mockedGetPlannedExpense.mockResolvedValueOnce(original);
    renderEditPlannedExpensePage("/planned-expenses/planned-expense-id/edit?fromMonth=2026-07");

    await user.clear(await screen.findByLabelText("Amount"));
    await user.type(screen.getByLabelText("Amount"), "20.75");
    fireEvent.change(screen.getByLabelText("Category"), { target: { value: "transport" } });
    await user.clear(screen.getByLabelText("Note"));
    await user.type(screen.getByLabelText("Note"), "  Train  ");
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() => expect(mockedUpdatePlannedExpense).toHaveBeenCalledTimes(1));

    expect(mockedUpdatePlannedExpense).toHaveBeenCalledWith({
      ...original,
      amountCents: 2075,
      categoryId: "transport",
      note: "Train",
      updatedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
    });
    expect(mockedUpdatePlannedExpense.mock.calls[0]?.[0].createdAt).toBe(original.createdAt);
    expect(mockedUpdatePlannedExpense.mock.calls[0]?.[0].plannedMonth).toBe(original.plannedMonth);
    expect(mockedUpdatePlannedExpense.mock.calls[0]?.[0].updatedAt).not.toBe(original.updatedAt);
    expect(screen.getByLabelText("current location")).toHaveTextContent("/expenses?month=2026-07");
  });

  it("rejects invalid edits without updating the planned expense", async () => {
    const user = userEvent.setup();
    renderEditPlannedExpensePage("/planned-expenses/planned-expense-id/edit?fromMonth=2026-07");

    await user.clear(await screen.findByLabelText("Amount"));
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    expect(screen.getByText("Enter an amount.")).toBeInTheDocument();
    expect(mockedUpdatePlannedExpense).not.toHaveBeenCalled();
  });

  it("shows a save error, re-enables submit, and stays on the page when save fails", async () => {
    const user = userEvent.setup();

    mockedUpdatePlannedExpense.mockRejectedValueOnce(new Error("failed"));
    renderEditPlannedExpensePage("/planned-expenses/planned-expense-id/edit?fromMonth=2026-07");

    await user.click(await screen.findByRole("button", { name: /save changes/i }));

    expect(await screen.findByText("The expense could not be updated. Try again.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /save changes/i })).toBeEnabled();
    expect(screen.queryByLabelText("current location")).not.toBeInTheDocument();
  });

  it("shows a recoverable not-found state for missing planned expenses", async () => {
    mockedGetPlannedExpense.mockResolvedValueOnce(undefined);

    renderEditPlannedExpensePage("/planned-expenses/missing/edit?fromMonth=2026-07");

    expect(await screen.findByText("Expense not found")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Return to expenses" })).toHaveAttribute(
      "href",
      "/expenses?month=2026-07"
    );
    expect(mockedUpdatePlannedExpense).not.toHaveBeenCalled();
  });

  it("shows a load error when the planned expense cannot be loaded", async () => {
    mockedGetPlannedExpense.mockRejectedValueOnce(new Error("failed"));

    renderEditPlannedExpensePage("/planned-expenses/planned-expense-id/edit?fromMonth=2026-07");

    expect(await screen.findByText("The expense could not be loaded from this browser.")).toBeInTheDocument();
    expect(mockedUpdatePlannedExpense).not.toHaveBeenCalled();
  });

  it("requires confirmation before deleting from the edit experience", async () => {
    const user = userEvent.setup();
    renderEditPlannedExpensePage("/planned-expenses/planned-expense-id/edit?fromMonth=2026-07");

    await user.click(await screen.findByRole("button", { name: "Delete this planned expense" }));

    expect(screen.getByText("This destructive action permanently removes the planned expense.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete permanently" })).toBeInTheDocument();
    expect(mockedDeletePlannedExpense).not.toHaveBeenCalled();
  });

  it("cancels deletion without changing the planned expense and stays in edit", async () => {
    const user = userEvent.setup();
    renderEditPlannedExpensePage("/planned-expenses/planned-expense-id/edit?fromMonth=2026-07");

    await user.click(await screen.findByRole("button", { name: "Delete this planned expense" }));
    await user.click(screen.getByRole("button", { name: "Cancel deletion" }));

    expect(screen.queryByRole("button", { name: "Delete permanently" })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Amount")).toHaveValue("12.50");
    expect(screen.queryByLabelText("current location")).not.toBeInTheDocument();
    expect(mockedDeletePlannedExpense).not.toHaveBeenCalled();
  });

  it("deletes a planned expense and returns to the originating month", async () => {
    const user = userEvent.setup();
    renderEditPlannedExpensePage("/planned-expenses/planned-expense-id/edit?fromMonth=2026-07");

    await user.click(await screen.findByRole("button", { name: "Delete this planned expense" }));
    await user.click(screen.getByRole("button", { name: "Delete permanently" }));

    await waitFor(() => expect(mockedDeletePlannedExpense).toHaveBeenCalledWith("planned-expense-id"));
    expect(screen.getByLabelText("current location")).toHaveTextContent("/expenses?month=2026-07");
  });

  it("falls back to the expenses list after delete when the originating month is unknown", async () => {
    const user = userEvent.setup();
    renderEditPlannedExpensePage("/planned-expenses/planned-expense-id/edit?fromMonth=bad");

    await user.click(await screen.findByRole("button", { name: "Delete this planned expense" }));
    await user.click(screen.getByRole("button", { name: "Delete permanently" }));

    await waitFor(() => expect(mockedDeletePlannedExpense).toHaveBeenCalledWith("planned-expense-id"));
    expect(screen.getByLabelText("current location")).toHaveTextContent("/expenses");
  });

  it("shows a delete error, leaves the planned expense loaded, and allows retry when deletion fails", async () => {
    const user = userEvent.setup();

    mockedDeletePlannedExpense.mockRejectedValueOnce(new Error("failed"));
    renderEditPlannedExpensePage("/planned-expenses/planned-expense-id/edit?fromMonth=2026-07");

    await user.click(await screen.findByRole("button", { name: "Delete this planned expense" }));
    await user.click(screen.getByRole("button", { name: "Delete permanently" }));

    expect(await screen.findByText("The expense could not be deleted. Try again.")).toBeInTheDocument();
    expect(screen.getByLabelText("Amount")).toHaveValue("12.50");
    expect(screen.getByRole("button", { name: "Delete permanently" })).toBeEnabled();
    expect(screen.queryByLabelText("current location")).not.toBeInTheDocument();
  });
});
