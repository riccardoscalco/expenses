import { currentMonthLastIsoDate, isValidIsoDate } from "../lib/date";
import { parseAmountToCents } from "../lib/money";

export type ExpenseFormValues = {
  amount: string;
  categoryId: string;
  date: string;
  note: string;
};

export type PlannedExpenseFormValues = Omit<ExpenseFormValues, "date">;

export type ExpenseFormErrorCode =
  | "amountRequired"
  | "amountInvalid"
  | "categoryRequired"
  | "dateRequired"
  | "dateInvalid"
  | "dateAfterCurrentMonth";

export type ExpenseFormErrors = Partial<Record<"amount" | "categoryId" | "date", ExpenseFormErrorCode>>;

export type PlannedExpenseFormErrors = Partial<Record<"amount" | "categoryId", ExpenseFormErrorCode>>;

export type ValidExpenseFormValues = {
  amountCents: number;
  categoryId: string;
  date: string;
  note: string;
};

export type ValidPlannedExpenseFormValues = Omit<ValidExpenseFormValues, "date">;

function validateExpenseFields(values: PlannedExpenseFormValues) {
  const nextErrors: PlannedExpenseFormErrors = {};
  const amountCents = parseAmountToCents(values.amount);

  if (!values.amount.trim()) {
    nextErrors.amount = "amountRequired";
  } else if (amountCents === null) {
    nextErrors.amount = "amountInvalid";
  }

  if (!values.categoryId) {
    nextErrors.categoryId = "categoryRequired";
  }

  return { amountCents, nextErrors };
}

export function validateExpenseForm(values: ExpenseFormValues) {
  const { amountCents, nextErrors } = validateExpenseFields(values);
  const errors: ExpenseFormErrors = { ...nextErrors };

  if (!values.date) {
    errors.date = "dateRequired";
  } else if (!isValidIsoDate(values.date)) {
    errors.date = "dateInvalid";
  } else if (values.date > currentMonthLastIsoDate()) {
    errors.date = "dateAfterCurrentMonth";
  }

  if (Object.keys(errors).length > 0 || amountCents === null) {
    return { errors, values: null };
  }

  return {
    errors,
    values: {
      amountCents,
      categoryId: values.categoryId,
      date: values.date,
      note: values.note.trim(),
    },
  };
}

export function validatePlannedExpenseForm(values: PlannedExpenseFormValues) {
  const { amountCents, nextErrors } = validateExpenseFields(values);

  if (Object.keys(nextErrors).length > 0 || amountCents === null) {
    return { errors: nextErrors, values: null };
  }

  return {
    errors: nextErrors,
    values: {
      amountCents,
      categoryId: values.categoryId,
      note: values.note.trim(),
    },
  };
}

export function centsToAmountInput(cents: number) {
  return (cents / 100).toFixed(2);
}
