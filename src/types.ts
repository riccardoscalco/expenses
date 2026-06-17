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
  isHidden: boolean;
  isExpenseGroupCollapsed?: boolean;
  createdAt: string;
  updatedAt: string;
};
