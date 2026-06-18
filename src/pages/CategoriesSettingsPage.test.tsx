import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createCategory,
  hideCategory,
  listCategories,
  restoreCategory,
  updateCategoryLabel,
} from "../lib/db";
import type { Category } from "../types";
import { CategoriesSettingsPage } from "./CategoriesSettingsPage";

vi.mock("../lib/db", () => ({
  createCategory: vi.fn(),
  hideCategory: vi.fn(),
  listCategories: vi.fn(),
  restoreCategory: vi.fn(),
  updateCategoryLabel: vi.fn(),
}));

vi.mock("../lib/id", () => ({
  createId: () => "generated-category-id",
}));

const mockedCreateCategory = vi.mocked(createCategory);
const mockedHideCategory = vi.mocked(hideCategory);
const mockedListCategories = vi.mocked(listCategories);
const mockedRestoreCategory = vi.mocked(restoreCategory);
const mockedUpdateCategoryLabel = vi.mocked(updateCategoryLabel);

function renderCategoriesSettingsPage() {
  const router = createMemoryRouter(
    [{ path: "/settings/categories", element: <CategoriesSettingsPage /> }],
    { initialEntries: ["/settings/categories"] }
  );

  render(<RouterProvider router={router} />);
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

describe("CategoriesSettingsPage", () => {
  beforeEach(() => {
    mockedCreateCategory.mockResolvedValue(undefined);
    mockedHideCategory.mockResolvedValue(undefined);
    mockedListCategories.mockResolvedValue([
      category({ id: "groceries", label: "Groceries" }),
      category({ id: "home", label: "Home" }),
      category({ id: "transport", label: "Transport", isHidden: true }),
    ]);
    mockedRestoreCategory.mockResolvedValue(undefined);
    mockedUpdateCategoryLabel.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("renders active and archived categories separately", async () => {
    renderCategoriesSettingsPage();

    const activeSection = await screen.findByRole("heading", { name: "Active categories" });
    const hiddenSection = screen.getByRole("heading", { name: "Archived categories" });

    expect(within(activeSection.closest("section")!).getByText("Groceries")).toBeInTheDocument();
    expect(within(hiddenSection.closest("section")!).getByText("Transport")).toBeInTheDocument();
  });

  it("adds a category and clears the input", async () => {
    const user = userEvent.setup();
    renderCategoriesSettingsPage();

    await user.type(await screen.findByLabelText("Add category"), "  Snacks  ");
    await user.click(screen.getByRole("button", { name: "Add category" }));

    await waitFor(() => expect(mockedCreateCategory).toHaveBeenCalledTimes(1));
    expect(mockedCreateCategory).toHaveBeenCalledWith({
      id: "generated-category-id",
      label: "Snacks",
      isHidden: false,
      isUserRenamed: true,
      createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      updatedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
    });
    expect(screen.getByLabelText("Add category")).toHaveValue("");
  });

  it("shows validation errors for empty and duplicate labels", async () => {
    const user = userEvent.setup();
    renderCategoriesSettingsPage();

    await user.click(await screen.findByRole("button", { name: "Add category" }));
    expect(screen.getByText("Enter a category name.")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Add category"), "groceries");
    await user.click(screen.getByRole("button", { name: "Add category" }));
    expect(screen.getByText("An active category already uses this name.")).toBeInTheDocument();
    expect(mockedCreateCategory).not.toHaveBeenCalled();
  });

  it("renames a category", async () => {
    const user = userEvent.setup();
    renderCategoriesSettingsPage();

    const renameButtons = await screen.findAllByRole("button", { name: "Rename" });
    await user.click(renameButtons[0]);
    await user.clear(screen.getByLabelText("Category name"));
    await user.type(screen.getByLabelText("Category name"), "Market");
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(mockedUpdateCategoryLabel).toHaveBeenCalledWith("groceries", "Market"));
  });

  it("archives a category", async () => {
    const user = userEvent.setup();
    renderCategoriesSettingsPage();

    const hideButtons = await screen.findAllByRole("button", { name: "Archive" });
    await user.click(hideButtons[0]);

    await waitFor(() => expect(mockedHideCategory).toHaveBeenCalledWith("groceries"));
  });

  it("prevents archiving the last active category", async () => {
    const user = userEvent.setup();
    mockedListCategories.mockResolvedValueOnce([
      category({ id: "groceries", label: "Groceries" }),
      category({ id: "transport", label: "Transport", isHidden: true }),
    ]);

    renderCategoriesSettingsPage();

    await user.click(await screen.findByRole("button", { name: "Archive" }));

    expect(screen.getByText("At least one active category is required.")).toBeInTheDocument();
    expect(mockedHideCategory).not.toHaveBeenCalled();
  });

  it("restores an archived category", async () => {
    const user = userEvent.setup();
    renderCategoriesSettingsPage();

    await user.click(await screen.findByRole("button", { name: "Restore" }));

    await waitFor(() => expect(mockedRestoreCategory).toHaveBeenCalledWith("transport"));
  });

  it("shows persistence errors", async () => {
    const user = userEvent.setup();
    mockedCreateCategory.mockRejectedValueOnce(new Error("failed"));

    renderCategoriesSettingsPage();

    await user.type(await screen.findByLabelText("Add category"), "Snacks");
    await user.click(screen.getByRole("button", { name: "Add category" }));

    expect(await screen.findByText("The category could not be saved. Try again.")).toBeInTheDocument();
  });
});
