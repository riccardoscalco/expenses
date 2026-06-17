import { isValidIsoDate } from "../lib/date";
import { parseAmountToCents } from "../lib/money";

export type ExpenseFormValues = {
  amount: string;
  categoryId: string;
  date: string;
  note: string;
};

export type ExpenseFormErrors = Partial<Record<"amount" | "categoryId" | "date", string>>;

export type ValidExpenseFormValues = {
  amountCents: number;
  categoryId: string;
  date: string;
  note: string;
};

export function validateExpenseForm(values: ExpenseFormValues) {
  const nextErrors: ExpenseFormErrors = {};
  const amountCents = parseAmountToCents(values.amount);

  if (!values.amount.trim()) {
    nextErrors.amount = "Enter an amount.";
  } else if (amountCents === null) {
    nextErrors.amount = "Enter a valid amount greater than zero.";
  }

  if (!values.categoryId) {
    nextErrors.categoryId = "Choose a category.";
  }

  if (!values.date) {
    nextErrors.date = "Choose a date.";
  } else if (!isValidIsoDate(values.date)) {
    nextErrors.date = "Choose a valid date.";
  }

  if (Object.keys(nextErrors).length > 0 || amountCents === null) {
    return { errors: nextErrors, values: null };
  }

  return {
    errors: nextErrors,
    values: {
      amountCents,
      categoryId: values.categoryId,
      date: values.date,
      note: values.note.trim(),
    },
  };
}

export function centsToAmountInput(cents: number) {
  return (cents / 100).toFixed(2);
}
