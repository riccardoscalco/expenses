import { describe, expect, it } from "vitest";

import type { Category } from "../types";
import {
  getCategoryDisplayLabel,
  getCategoryLabel,
  getCategoryName,
  hasDuplicateActiveCategoryLabel,
  listVisibleCategories,
} from "./categories";

describe("getCategoryName", () => {
  it("returns the display name for a known category id", () => {
    expect(getCategoryName("groceries")).toBe("Groceries");
  });

  it("returns Unknown for an unknown category id", () => {
    expect(getCategoryName("missing")).toBe("Unknown");
  });
});

describe("category utilities", () => {
  const categories: Category[] = [
    category({ id: "groceries", label: "Groceries" }),
    category({ id: "transport", label: "Transport", isHidden: true }),
  ];

  it("returns the display label for a known category id", () => {
    expect(getCategoryLabel("groceries", categories)).toBe("Groceries");
  });

  it("returns Unknown for a missing category id", () => {
    expect(getCategoryLabel("missing", categories)).toBe("Unknown");
  });

  it("localizes default category labels when they have not been renamed", () => {
    const translate = (key: string) =>
      key === "categories.default.groceries" ? "Spesa" : key;

    expect(
      getCategoryDisplayLabel(
        category({
          id: "groceries",
          label: "Groceries",
          defaultCategoryId: "groceries",
          isUserRenamed: false,
        }),
        translate
      )
    ).toBe("Spesa");
  });

  it("does not translate renamed default categories or user-created categories", () => {
    const translate = () => "Translated";

    expect(
      getCategoryDisplayLabel(
        category({
          id: "groceries",
          label: "Market",
          defaultCategoryId: "groceries",
          isUserRenamed: true,
        }),
        translate
      )
    ).toBe("Market");
    expect(getCategoryDisplayLabel(category({ id: "custom", label: "Snacks" }), translate)).toBe("Snacks");
  });

  it("localizes the fallback label for missing categories", () => {
    expect(getCategoryLabel("missing", categories, () => "Sconosciuta")).toBe("Sconosciuta");
  });

  it("filters active categories", () => {
    expect(listVisibleCategories(categories).map((item) => item.id)).toEqual(["groceries"]);
  });

  it("detects duplicate active labels case-insensitively", () => {
    expect(hasDuplicateActiveCategoryLabel(" groceries ", categories)).toBe(true);
    expect(hasDuplicateActiveCategoryLabel("transport", categories)).toBe(false);
  });

  it("ignores the current category when checking duplicates", () => {
    expect(hasDuplicateActiveCategoryLabel("Groceries", categories, "groceries")).toBe(false);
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
