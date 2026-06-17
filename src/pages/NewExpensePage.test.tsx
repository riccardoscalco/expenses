import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { predefinedCategories } from "../lib/categories";
import { createExpense } from "../lib/db";
import type { Expense } from "../types";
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
}));

vi.mock("../lib/date", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/date")>();

  return {
    ...actual,
    isValidIsoDate: dateMocks.isValidIsoDate,
    todayIsoDate: () => "2026-06-17",
  };
});

vi.mock("../lib/id", () => ({
  createId: () => "generated-id",
}));

const mockedCreateExpense = vi.mocked(createExpense);

function LocationProbe() {
  const location = useLocation();
  return <output aria-label="current location">{`${location.pathname}${location.search}`}</output>;
}

function renderNewExpensePage(initialEntry: string) {
  const router = createMemoryRouter(
    [
      { path: "/expenses/new", element: <NewExpensePage /> },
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
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("renders empty fields with today's date and the first category selected", () => {
    renderNewExpensePage("/expenses/new");

    expect(screen.getByLabelText("Amount")).toHaveValue("");
    expect(screen.getByLabelText("Note")).toHaveValue("");
    expect(screen.getByLabelText("Date")).toHaveValue("2026-06-17");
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

    await user.click(screen.getByRole("button", { name: /save expense/i }));

    expect(screen.getByText("Enter an amount.")).toBeInTheDocument();
    expect(mockedCreateExpense).not.toHaveBeenCalled();
  });

  it("shows amount validation and does not save when amount is invalid", async () => {
    const user = userEvent.setup();
    renderNewExpensePage("/expenses/new");

    await user.type(screen.getByLabelText("Amount"), "12.345");
    await user.click(screen.getByRole("button", { name: /save expense/i }));

    expect(screen.getByText("Enter a valid amount greater than zero.")).toBeInTheDocument();
    expect(mockedCreateExpense).not.toHaveBeenCalled();
  });

  it("shows category validation and does not save when category is empty", async () => {
    const user = userEvent.setup();
    renderNewExpensePage("/expenses/new");

    await user.type(screen.getByLabelText("Amount"), "12.50");
    fireEvent.change(screen.getByLabelText("Category"), { target: { value: "" } });
    await user.click(screen.getByRole("button", { name: /save expense/i }));

    expect(screen.getByText("Choose a category.")).toBeInTheDocument();
    expect(mockedCreateExpense).not.toHaveBeenCalled();
  });

  it("shows date validation and does not save when date is invalid", async () => {
    const user = userEvent.setup();
    dateMocks.isValidIsoDate.mockReturnValueOnce(false);
    renderNewExpensePage("/expenses/new");

    await user.type(screen.getByLabelText("Amount"), "12.50");
    await user.click(screen.getByRole("button", { name: /save expense/i }));

    expect(screen.getByText("Choose a valid date.")).toBeInTheDocument();
    expect(mockedCreateExpense).not.toHaveBeenCalled();
  });

  it("saves a valid expense and navigates to the expense month", async () => {
    const user = userEvent.setup();
    renderNewExpensePage("/expenses/new");

    await user.type(screen.getByLabelText("Amount"), "12.50");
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
      updatedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
    } satisfies Expense);
    expect(screen.getByLabelText("current location")).toHaveTextContent("/expenses?month=2026-05");
  });

  it("shows a save error, re-enables submit, and stays on the page when save fails", async () => {
    const user = userEvent.setup();
    mockedCreateExpense.mockRejectedValueOnce(new Error("failed"));
    renderNewExpensePage("/expenses/new");

    await user.type(screen.getByLabelText("Amount"), "12.50");
    await user.click(screen.getByRole("button", { name: /save expense/i }));

    expect(await screen.findByText("The expense could not be saved. Try again.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /save expense/i })).toBeEnabled();
    expect(screen.queryByLabelText("current location")).not.toBeInTheDocument();
  });

  it("disables submit while save is pending", async () => {
    const user = userEvent.setup();
    let resolveSave: () => void = () => {};
    mockedCreateExpense.mockReturnValueOnce(new Promise<void>((resolve) => {
      resolveSave = resolve;
    }));
    renderNewExpensePage("/expenses/new");

    await user.type(screen.getByLabelText("Amount"), "12.50");
    await user.click(screen.getByRole("button", { name: /save expense/i }));

    expect(screen.getByRole("button", { name: /save expense/i })).toBeDisabled();
    resolveSave();
  });
});
