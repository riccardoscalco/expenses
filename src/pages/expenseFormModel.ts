import { isValidIsoDate } from "../lib/date";
import { parseAmountToCents } from "../lib/money";

export type ExpenseFormValues = {
  amount: string;
  categoryId: string;
  date: string;
  note: string;
};

export type ExpenseFormErrorCode =
  | "amountRequired"
  | "amountInvalid"
  | "categoryRequired"
  | "dateRequired"
  | "dateInvalid";

export type ExpenseFormErrors = Partial<Record<"amount" | "categoryId" | "date", ExpenseFormErrorCode>>;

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
    nextErrors.amount = "amountRequired";
  } else if (amountCents === null) {
    nextErrors.amount = "amountInvalid";
  }

  if (!values.categoryId) {
    nextErrors.categoryId = "categoryRequired";
  }

  if (!values.date) {
    nextErrors.date = "dateRequired";
  } else if (!isValidIsoDate(values.date)) {
    nextErrors.date = "dateInvalid";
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
