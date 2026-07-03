export type Expense = {
  id: string;
  amountCents: number;
  categoryId: string;
  date: string;
  note: string;
  isRecurringExpense?: boolean;
  recurringExpenseId?: string;
  recurringExpenseMonth?: string;
  createdAt: string;
  updatedAt?: string;
};

export type RecurringExpense = {
  id: string;
  amountCents: number;
  categoryId: string;
  note: string;
  recurrence: "monthly" | "yearly";
  month?: number;
  createdAt: string;
  updatedAt: string;
};

export type PlannedExpense = {
  id: string;
  amountCents: number;
  categoryId: string;
  plannedMonth: string;
  note: string;
  createdAt: string;
  updatedAt?: string;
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

export const supportedThemes = ["neutral", "blue", "gold", "purple"] as const;
export type AppTheme = (typeof supportedThemes)[number];

export type AppSetting =
  | {
      key: "language";
      value: "en" | "it";
    }
  | {
      key: "lastBackupDownloadedAt";
      value: string;
    }
  | {
      key: "theme";
      value: AppTheme;
    }
  | {
      key: "monthlyBudgetCents";
      value: number;
    };
