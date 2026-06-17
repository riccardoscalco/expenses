import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { appRoutes } from "../routes";

vi.mock("../lib/db", () => ({
  listExpensesForMonth: vi.fn(),
  listCategories: vi.fn(),
  listActiveCategories: vi.fn(),
  createExpense: vi.fn(),
}));

function renderRoute(initialEntry: string) {
  const router = createMemoryRouter(appRoutes, { initialEntries: [initialEntry] });

  render(<RouterProvider router={router} />);
}

describe("not-found routing", () => {
  it.each(["/unknown", "/expenses/unknown"])(
    "renders the not-found page for %s",
    (entry) => {
      renderRoute(entry);

      expect(screen.getByRole("heading", { level: 1, name: "Page not found" })).toBeInTheDocument();
      expect(screen.getByText("We couldn't find the page you're looking for.")).toBeInTheDocument();
      expect(screen.queryByText("Unexpected Application Error!")).not.toBeInTheDocument();
    }
  );

  it("provides recovery links inside the app layout", () => {
    renderRoute("/missing");

    expect(screen.getByRole("main")).toContainElement(
      screen.getByRole("heading", { level: 1, name: "Page not found" })
    );
    expect(screen.getByText("Family Expenses")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to expenses" })).toHaveAttribute("href", "/expenses");
    expect(screen.getByRole("link", { name: "Add expense" })).toHaveAttribute("href", "/expenses/new");
  });
});
