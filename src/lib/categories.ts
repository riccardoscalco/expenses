import type { Category, DefaultCategoryId } from "../types";

const now = "2026-01-01T00:00:00.000Z";

export const defaultCategoryIds: DefaultCategoryId[] = [
  "groceries",
  "home",
  "transport",
  "health",
  "school",
  "leisure",
  "other",
];

const defaultCategoryLabels: Record<DefaultCategoryId, string> = {
  groceries: "Groceries",
  home: "Home",
  transport: "Transport",
  health: "Health",
  school: "School",
  leisure: "Leisure",
  other: "Other",
};

export const predefinedCategories: Category[] = [
  ...defaultCategoryIds,
].map((id) => ({
  id,
  label: defaultCategoryLabels[id],
  defaultCategoryId: id,
  isUserRenamed: false,
  isHidden: false,
  isExpenseGroupCollapsed: false,
  createdAt: now,
  updatedAt: now,
}));

export function getCategoryLabel(
  categoryId: string,
  categories: Category[],
  translate?: (key: string) => string
) {
  const category = categories.find((item) => item.id === categoryId);

  if (!category) {
    return translate?.("categories.unknown") ?? "Unknown";
  }

  return getCategoryDisplayLabel(category, translate);
}

export function getCategoryDisplayLabel(category: Category, translate?: (key: string) => string) {
  if (category.defaultCategoryId && !category.isUserRenamed) {
    return translate?.(`categories.default.${category.defaultCategoryId}`) ?? category.label;
  }

  return category.label;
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
