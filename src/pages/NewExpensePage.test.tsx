import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import i18n from "../i18n";
import { predefinedCategories } from "../lib/categories";
import { createExpense, createPlannedExpense, listActiveCategories } from "../lib/db";
import type { Expense, PlannedExpense } from "../types";
import { NewExpensePage } from "./NewExpensePage";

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
  createExpense: vi.fn(),
  createPlannedExpense: vi.fn(),
  listActiveCategories: vi.fn(),
}));

vi.mock("../lib/date", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/date")>();

  return {
    ...actual,
    currentMonthKey: () => "2026-06",
    currentMonthLastIsoDate: () => "2026-06-30",
    isValidIsoDate: dateMocks.isValidIsoDate,
    todayIsoDate: () => "2026-06-17",
  };
});

vi.mock("../lib/id", () => ({
  createId: () => "generated-id",
}));

const mockedCreateExpense = vi.mocked(createExpense);
const mockedCreatePlannedExpense = vi.mocked(createPlannedExpense);
const mockedListActiveCategories = vi.mocked(listActiveCategories);

function LocationProbe() {
  const location = useLocation();
  return <output aria-label="current location">{`${location.pathname}${location.search}`}</output>;
}

function renderNewExpensePage(initialEntry: string) {
  const router = createMemoryRouter(
    [
      {
        path: "/expenses/new",
        element: (
          <>
            <NewExpensePage />
            <LocationProbe />
          </>
        ),
      },
      { path: "/expenses", element: <LocationProbe /> },
    ],
    { initialEntries: [initialEntry] }
  );

  render(<RouterProvider router={router} />);
}

describe("NewExpensePage", () => {
  beforeEach(() => {
    dateMocks.isValidIsoDate.mockClear();
    mockedCreateExpense.mockResolvedValue(undefined);
    mockedCreatePlannedExpense.mockResolvedValue(undefined);
    mockedListActiveCategories.mockResolvedValue(predefinedCategories);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it("renders empty fields with today's date and the first category selected", async () => {
    renderNewExpensePage("/expenses/new");

    expect(await screen.findByLabelText("Amount")).toHaveValue("");
    expect(screen.getByLabelText("Note")).toHaveValue("");
    expect(screen.getByLabelText("Date")).toHaveValue("2026-06-17");
    expect(screen.getByLabelText("Date")).toHaveAttribute("max", "2026-06-30");
    expect(screen.getByLabelText("Category")).toHaveValue(predefinedCategories[0].id);
  });

  it("renders the planned-expense form without a date for future months", async () => {
    renderNewExpensePage("/expenses/new?fromMonth=2026-07");

    expect(await screen.findByRole("heading", { name: "Plan family expense" })).toBeInTheDocument();
    expect(screen.getByLabelText("Amount")).toHaveValue("");
    expect(screen.getByLabelText("Note")).toHaveValue("");
    expect(screen.queryByLabelText("Date")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Category")).toHaveValue(predefinedCategories[0].id);
  });

  it.each([
    ["/expenses/new", "/expenses"],
    ["/expenses/new?fromMonth=bad", "/expenses"],
    ["/expenses/new?fromMonth=2026-05", "/expenses?month=2026-05"],
  ])("uses the expected back link for %s", (entry, expectedHref) => {
    renderNewExpensePage(entry);

    expect(screen.getByLabelText("Back to expenses")).toHaveAttribute("href", expectedHref);
  });

  it("shows amount validation and does not save when amount is missing", async () => {
    const user = userEvent.setup();
    renderNewExpensePage("/expenses/new");

    await user.click(await screen.findByRole("button", { name: /save expense/i }));

    expect(screen.getByText("Enter an amount.")).toBeInTheDocument();
    expect(mockedCreateExpense).not.toHaveBeenCalled();
  });

  it("localizes validation messages in Italian", async () => {
    const user = userEvent.setup();
    await i18n.changeLanguage("it");
    renderNewExpensePage("/expenses/new");

    await user.click(await screen.findByRole("button", { name: /salva spesa/i }));

    expect(screen.getByText("Inserisci un importo.")).toBeInTheDocument();
    expect(mockedCreateExpense).not.toHaveBeenCalled();
  });

  it("shows amount validation and does not save when amount is invalid", async () => {
    const user = userEvent.setup();
    renderNewExpensePage("/expenses/new");

    await user.type(await screen.findByLabelText("Amount"), "12.345");
    await user.click(screen.getByRole("button", { name: /save expense/i }));

    expect(screen.getByText("Enter a valid non-zero amount.")).toBeInTheDocument();
    expect(mockedCreateExpense).not.toHaveBeenCalled();
  });

  it("shows category validation and does not save when category is empty", async () => {
    const user = userEvent.setup();
    renderNewExpensePage("/expenses/new");

    await user.type(await screen.findByLabelText("Amount"), "12.50");
    fireEvent.change(screen.getByLabelText("Category"), { target: { value: "" } });
    await user.click(screen.getByRole("button", { name: /save expense/i }));

    expect(screen.getByText("Choose a category.")).toBeInTheDocument();
    expect(mockedCreateExpense).not.toHaveBeenCalled();
  });

  it("shows date validation and does not save when date is invalid", async () => {
    const user = userEvent.setup();
    dateMocks.isValidIsoDate.mockReturnValueOnce(false);
    renderNewExpensePage("/expenses/new");

    await user.type(await screen.findByLabelText("Amount"), "12.50");
    await user.click(screen.getByRole("button", { name: /save expense/i }));

    expect(screen.getByText("Choose a valid date.")).toBeInTheDocument();
    expect(mockedCreateExpense).not.toHaveBeenCalled();
  });

  it("localizes later-month date validation messages in Italian", async () => {
    const user = userEvent.setup();
    await i18n.changeLanguage("it");
    renderNewExpensePage("/expenses/new");

    await user.type(await screen.findByLabelText("Importo"), "12,50");
    await user.clear(screen.getByLabelText("Data"));
    await user.type(screen.getByLabelText("Data"), "2026-07-01");
    await user.click(screen.getByRole("button", { name: /salva spesa/i }));

    expect(screen.getByText("Scegli una data entro la fine del mese corrente.")).toBeInTheDocument();
    expect(mockedCreateExpense).not.toHaveBeenCalled();
  });

  it("saves a valid expense, stays on the page, shows success, and resets the form", async () => {
    const user = userEvent.setup();
    renderNewExpensePage("/expenses/new");

    await user.type(await screen.findByLabelText("Amount"), "12.50");
    await user.clear(screen.getByLabelText("Date"));
    await user.type(screen.getByLabelText("Date"), "2026-05-20");
    await user.type(screen.getByLabelText("Note"), "  Lunch  ");
    await user.click(screen.getByRole("button", { name: /save expense/i }));

    await waitFor(() => expect(mockedCreateExpense).toHaveBeenCalledTimes(1));

    expect(mockedCreateExpense).toHaveBeenCalledWith({
      id: "generated-id",
      amountCents: 1250,
      categoryId: predefinedCategories[0].id,
      date: "2026-05-20",
      note: "Lunch",
      createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
    } satisfies Expense);
    expect(mockedCreateExpense.mock.calls[0]?.[0]).not.toHaveProperty("updatedAt");
    expect(screen.getByLabelText("current location")).toHaveTextContent("/expenses/new");
    expect(screen.getByText("Expense added")).toBeInTheDocument();
    expect(screen.getByLabelText("Amount")).toHaveValue("");
    expect(screen.getByLabelText("Note")).toHaveValue("");
    expect(screen.getByLabelText("Date")).toHaveValue("2026-06-17");
    expect(screen.getByLabelText("Category")).toHaveValue(predefinedCategories[0].id);
  });

  it("saves a future date within the current calendar month", async () => {
    const user = userEvent.setup();
    renderNewExpensePage("/expenses/new");

    await user.type(await screen.findByLabelText("Amount"), "12.50");
    await user.clear(screen.getByLabelText("Date"));
    await user.type(screen.getByLabelText("Date"), "2026-06-30");
    await user.click(screen.getByRole("button", { name: /save expense/i }));

    await waitFor(() => expect(mockedCreateExpense).toHaveBeenCalledTimes(1));

    expect(mockedCreateExpense).toHaveBeenCalledWith(
      expect.objectContaining({
        date: "2026-06-30",
      })
    );
  });

  it("rejects manual expense dates in later calendar months", async () => {
    const user = userEvent.setup();
    renderNewExpensePage("/expenses/new");

    await user.type(await screen.findByLabelText("Amount"), "12.50");
    await user.clear(screen.getByLabelText("Date"));
    await user.type(screen.getByLabelText("Date"), "2026-07-01");
    await user.click(screen.getByRole("button", { name: /save expense/i }));

    expect(screen.getByText("Choose a date within the current month.")).toBeInTheDocument();
    expect(mockedCreateExpense).not.toHaveBeenCalled();
  });

  it("saves a valid planned expense for the selected future month without creating an actual expense", async () => {
    const user = userEvent.setup();
    renderNewExpensePage("/expenses/new?fromMonth=2026-07");

    await user.type(await screen.findByLabelText("Amount"), "45.75");
    await user.type(screen.getByLabelText("Note"), "  Camp  ");
    await user.click(screen.getByRole("button", { name: /save planned expense/i }));

    await waitFor(() => expect(mockedCreatePlannedExpense).toHaveBeenCalledTimes(1));

    expect(mockedCreatePlannedExpense).toHaveBeenCalledWith({
      id: "generated-id",
      amountCents: 4575,
      categoryId: predefinedCategories[0].id,
      plannedMonth: "2026-07",
      note: "Camp",
      createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
    } satisfies PlannedExpense);
    expect(mockedCreateExpense).not.toHaveBeenCalled();
    expect(screen.getByText("Planned expense saved")).toBeInTheDocument();
    expect(screen.getByLabelText("Amount")).toHaveValue("");
    expect(screen.getByLabelText("Note")).toHaveValue("");
  });

  it("can save a second expense without leaving the page", async () => {
    const user = userEvent.setup();
    renderNewExpensePage("/expenses/new");

    await user.type(await screen.findByLabelText("Amount"), "12.50");
    await user.click(screen.getByRole("button", { name: /save expense/i }));

    await waitFor(() => expect(mockedCreateExpense).toHaveBeenCalledTimes(1));

    await user.type(screen.getByLabelText("Amount"), "8.25");
    await user.type(screen.getByLabelText("Note"), "Snack");
    await user.click(screen.getByRole("button", { name: /save expense/i }));

    await waitFor(() => expect(mockedCreateExpense).toHaveBeenCalledTimes(2));

    expect(mockedCreateExpense).toHaveBeenLastCalledWith(
      expect.objectContaining({
        amountCents: 825,
        note: "Snack",
        date: "2026-06-17",
        categoryId: predefinedCategories[0].id,
      })
    );
    expect(screen.getByLabelText("current location")).toHaveTextContent("/expenses/new");
  });

  it("removes the success message after the auto-dismiss interval", async () => {
    renderNewExpensePage("/expenses/new");

    fireEvent.change(await screen.findByLabelText("Amount"), { target: { value: "12.50" } });

    vi.useFakeTimers();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /save expense/i }));
    });

    expect(screen.getByText("Expense added")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(2500);
    });

    expect(screen.queryByText("Expense added")).not.toBeInTheDocument();
  });

  it("shows a save error, re-enables submit, keeps values, and stays on the page when save fails", async () => {
    const user = userEvent.setup();
    mockedCreateExpense.mockRejectedValueOnce(new Error("failed"));
    renderNewExpensePage("/expenses/new");

    await user.type(await screen.findByLabelText("Amount"), "12.50");
    await user.type(screen.getByLabelText("Note"), "Lunch");
    await user.click(screen.getByRole("button", { name: /save expense/i }));

    expect(await screen.findByText("The expense could not be saved. Try again.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /save expense/i })).toBeEnabled();
    expect(screen.queryByText("Expense added")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Amount")).toHaveValue("12.50");
    expect(screen.getByLabelText("Note")).toHaveValue("Lunch");
    expect(screen.getByLabelText("Date")).toHaveValue("2026-06-17");
    expect(screen.getByLabelText("Category")).toHaveValue(predefinedCategories[0].id);
    expect(screen.getByLabelText("current location")).toHaveTextContent("/expenses/new");
  });

  it("disables submit and keeps the form values while save is pending", async () => {
    const user = userEvent.setup();
    let resolveSave: () => void = () => {};
    mockedCreateExpense.mockReturnValueOnce(new Promise<void>((resolve) => {
      resolveSave = resolve;
    }));
    renderNewExpensePage("/expenses/new");

    await user.type(await screen.findByLabelText("Amount"), "12.50");
    await user.click(screen.getByRole("button", { name: /save expense/i }));

    expect(screen.getByRole("button", { name: /save expense/i })).toBeDisabled();
    expect(screen.getByLabelText("Amount")).toHaveValue("12.50");
    expect(screen.getByLabelText("Date")).toHaveValue("2026-06-17");
    resolveSave();
  });

  it("shows a saving spinner while save is pending", async () => {
    const user = userEvent.setup();
    let resolveSave: () => void = () => {};
    mockedCreateExpense.mockReturnValueOnce(new Promise<void>((resolve) => {
      resolveSave = resolve;
    }));
    renderNewExpensePage("/expenses/new");

    await user.type(await screen.findByLabelText("Amount"), "12.50");
    await user.click(screen.getByRole("button", { name: /save expense/i }));

    expect(screen.getByRole("status", { name: "Saving" })).toBeInTheDocument();
    resolveSave();
  });

  it("does not call createExpense again while save is pending", async () => {
    const user = userEvent.setup();
    let resolveSave: () => void = () => {};
    mockedCreateExpense.mockReturnValueOnce(new Promise<void>((resolve) => {
      resolveSave = resolve;
    }));
    renderNewExpensePage("/expenses/new");

    await user.type(await screen.findByLabelText("Amount"), "12.50");
    await user.click(screen.getByRole("button", { name: /save expense/i }));
    fireEvent.submit(screen.getByRole("button", { name: /save expense/i }).closest("form")!);

    expect(mockedCreateExpense).toHaveBeenCalledTimes(1);
    resolveSave();
  });

  it("does not save, show success, or reset the form after validation fails", async () => {
    const user = userEvent.setup();
    renderNewExpensePage("/expenses/new");

    await user.type(await screen.findByLabelText("Note"), "Lunch");
    await user.click(screen.getByRole("button", { name: /save expense/i }));

    expect(screen.getByText("Enter an amount.")).toBeInTheDocument();
    expect(mockedCreateExpense).not.toHaveBeenCalled();
    expect(screen.queryByText("Expense added")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Note")).toHaveValue("Lunch");
  });

  it("shows recovery action when no active categories are available", async () => {
    mockedListActiveCategories.mockResolvedValueOnce([]);

    renderNewExpensePage("/expenses/new");

    expect(await screen.findByText("No active categories")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Manage categories" })).toHaveAttribute(
      "href",
      "/settings/categories"
    );
  });
});
