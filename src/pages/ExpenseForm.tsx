import { type FormEvent, useEffect, useState } from "react";

import { Button } from "../components/ui/Button";
import { FieldError, Input, Label, Select, Textarea } from "../components/ui/Field";
import { PixelLoader, PixelSave } from "../components/ui/PixelIcon";
import type { Category } from "../types";
import {
  type ExpenseFormErrors,
  type ExpenseFormValues,
  type ValidExpenseFormValues,
  validateExpenseForm,
} from "./expenseFormModel";

type ExpenseFormProps = {
  categories: Category[];
  initialValues: ExpenseFormValues;
  isSaving: boolean;
  resetKey?: number;
  submitLabel: string;
  onSubmit: (values: ValidExpenseFormValues) => void;
};

export function ExpenseForm({
  categories,
  initialValues,
  isSaving,
  resetKey = 0,
  submitLabel,
  onSubmit,
}: ExpenseFormProps) {
  const [amount, setAmount] = useState(initialValues.amount);
  const [categoryId, setCategoryId] = useState(initialValues.categoryId);
  const [date, setDate] = useState(initialValues.date);
  const [note, setNote] = useState(initialValues.note);
  const [errors, setErrors] = useState<ExpenseFormErrors>({});

  useEffect(() => {
    setAmount(initialValues.amount);
    setCategoryId(initialValues.categoryId);
    setDate(initialValues.date);
    setNote(initialValues.note);
    setErrors({});
  }, [
    resetKey,
    initialValues.amount,
    initialValues.categoryId,
    initialValues.date,
    initialValues.note,
  ]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSaving) {
      return;
    }

    const result = validateExpenseForm({ amount, categoryId, date, note });
    setErrors(result.errors);

    if (!result.values) {
      return;
    }

    onSubmit(result.values);
  }

  return (
    <form className="space-y-5" onSubmit={handleSubmit} noValidate>
      <div className="space-y-2">
        <Label htmlFor="amount">Amount</Label>
        <Input
          id="amount"
          inputMode="decimal"
          placeholder="12.50"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          aria-invalid={Boolean(errors.amount)}
        />
        <FieldError message={errors.amount} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="category">Category</Label>
        <Select
          id="category"
          value={categoryId}
          onChange={(event) => setCategoryId(event.target.value)}
          aria-invalid={Boolean(errors.categoryId)}
        >
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.label}
              {category.isHidden ? " (hidden)" : ""}
            </option>
          ))}
        </Select>
        <FieldError message={errors.categoryId} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="date">Date</Label>
        <Input
          id="date"
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
          aria-invalid={Boolean(errors.date)}
        />
        <FieldError message={errors.date} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="note">Note</Label>
        <Textarea
          id="note"
          placeholder="Optional context"
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </div>

      <Button className="w-full sm:w-auto" type="submit" disabled={isSaving || categories.length === 0}>
        {isSaving ? (
          <PixelLoader aria-label="Saving" className="h-4 w-4 animate-spin" role="status" />
        ) : (
          <PixelSave className="h-4 w-4" />
        )}
        {submitLabel}
      </Button>
    </form>
  );
}
