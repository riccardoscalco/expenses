export type Expense = {
  id: string;
  amountCents: number;
  categoryId: string;
  date: string;
  note: string;
  createdAt: string;
  updatedAt: string;
};

export type Category = {
  id: string;
  label: string;
  defaultCategoryId?: DefaultCategoryId;
  isUserRenamed?: boolean;
  isHidden: boolean;
  isExpenseGroupCollapsed?: boolean;
  createdAt: string;
  updatedAt: string;
};

export type DefaultCategoryId =
  | "groceries"
  | "home"
  | "transport"
  | "health"
  | "school"
  | "leisure"
  | "other";

export type AppSetting = {
  key: "language";
  value: "en" | "it";
};
