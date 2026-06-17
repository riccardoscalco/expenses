import type { Category } from "../types";

const now = "2026-01-01T00:00:00.000Z";

export const predefinedCategories: Category[] = [
  "Groceries",
  "Home",
  "Transport",
  "Health",
  "School",
  "Leisure",
  "Other",
].map((name) => ({
  id: name.toLowerCase(),
  name,
  createdAt: now,
  updatedAt: now,
}));

export const categoriesById = new Map(
  predefinedCategories.map((category) => [category.id, category])
);

export function getCategoryName(categoryId: string) {
  return categoriesById.get(categoryId)?.name ?? "Unknown";
}
