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
].map((label) => ({
  id: label.toLowerCase(),
  label,
  isHidden: false,
  isExpenseGroupCollapsed: false,
  createdAt: now,
  updatedAt: now,
}));

export function getCategoryLabel(categoryId: string, categories: Category[]) {
  return categories.find((category) => category.id === categoryId)?.label ?? "Unknown";
}

export function getCategoryName(categoryId: string) {
  return getCategoryLabel(categoryId, predefinedCategories);
}

export function listVisibleCategories(categories: Category[]) {
  return categories.filter((category) => !category.isHidden);
}

export function hasDuplicateActiveCategoryLabel(
  label: string,
  categories: Category[],
  currentCategoryId?: string
) {
  const normalizedLabel = label.trim().toLocaleLowerCase();

  return categories.some(
    (category) =>
      !category.isHidden &&
      category.id !== currentCategoryId &&
      category.label.trim().toLocaleLowerCase() === normalizedLabel
  );
}
