import { parseAmountToCents } from "../lib/money";

export type RecurringExpenseFormValues = {
  amount: string;
  categoryId: string;
  recurrence: string;
  month: string;
  note: string;
};

export type RecurringExpenseFormErrorCode =
  | "amountRequired"
  | "amountInvalid"
  | "categoryRequired"
  | "recurrenceRequired"
  | "recurrenceInvalid"
  | "monthRequired"
  | "monthInvalid";

export type RecurringExpenseFormErrors = Partial<
  Record<"amount" | "categoryId" | "recurrence" | "month", RecurringExpenseFormErrorCode>
>;

export type ValidRecurringExpenseFormValues = {
  amountCents: number;
  categoryId: string;
  recurrence: "monthly" | "yearly";
  month?: number;
  note: string;
};

export function validateRecurringExpenseForm(values: RecurringExpenseFormValues) {
  const nextErrors: RecurringExpenseFormErrors = {};
  const amountCents = parseAmountToCents(values.amount);

  if (!values.amount.trim()) {
    nextErrors.amount = "amountRequired";
  } else if (amountCents === null) {
    nextErrors.amount = "amountInvalid";
  }

  if (!values.categoryId) {
    nextErrors.categoryId = "categoryRequired";
  }

  if (!values.recurrence) {
    nextErrors.recurrence = "recurrenceRequired";
  } else if (values.recurrence !== "monthly" && values.recurrence !== "yearly") {
    nextErrors.recurrence = "recurrenceInvalid";
  }

  const month = Number(values.month);

  if (values.recurrence === "yearly" && !values.month) {
    nextErrors.month = "monthRequired";
  } else if (
    values.recurrence === "yearly" &&
    (!Number.isInteger(month) || month < 1 || month > 12)
  ) {
    nextErrors.month = "monthInvalid";
  }

  if (Object.keys(nextErrors).length > 0 || amountCents === null) {
    return { errors: nextErrors, values: null };
  }

  return {
    errors: nextErrors,
    values: {
      amountCents,
      categoryId: values.categoryId,
      recurrence: values.recurrence as "monthly" | "yearly",
      month: values.recurrence === "yearly" ? month : undefined,
      note: values.note.trim(),
    },
  };
}
