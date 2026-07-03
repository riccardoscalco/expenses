import { type FormEvent, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, LoaderCircle, Save } from "lucide-react";

import { Button } from "../components/ui/Button";
import { FieldError, Input, Label, Select, Textarea } from "../components/ui/Field";
import { getCategoryDisplayLabel } from "../lib/categories";
import { currentMonthLastIsoDate } from "../lib/date";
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
  const { t } = useTranslation();
  const [amount, setAmount] = useState(initialValues.amount);
  const [categoryId, setCategoryId] = useState(initialValues.categoryId);
  const [date, setDate] = useState(initialValues.date);
  const [note, setNote] = useState(initialValues.note);
  const [errors, setErrors] = useState<ExpenseFormErrors>({});
  const maxDate = currentMonthLastIsoDate();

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
        <Label htmlFor="amount">{t("expenseForm.amount")}</Label>
        <Input
          className="font-number"
          id="amount"
          inputMode="decimal"
          placeholder={t("expenseForm.amountPlaceholder")}
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          aria-invalid={Boolean(errors.amount)}
        />
        <FieldError message={errors.amount ? t(`expenseForm.errors.${errors.amount}`) : undefined} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="category">{t("expenseForm.category")}</Label>
        <div className="relative">
          <Select
            className="appearance-none pr-11"
            id="category"
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
            aria-invalid={Boolean(errors.categoryId)}
          >
            {categories.map((category) => {
              const label = getCategoryDisplayLabel(category, t);

              return (
                <option key={category.id} value={category.id}>
                  {category.isHidden ? t("expenseForm.hiddenCategory", { label }) : label}
                </option>
              );
            })}
          </Select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-foreground" aria-hidden="true" />
        </div>
        <FieldError message={errors.categoryId ? t(`expenseForm.errors.${errors.categoryId}`) : undefined} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="date">{t("expenseForm.date")}</Label>
        <Input
          className="font-number"
          id="date"
          max={maxDate}
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
          aria-invalid={Boolean(errors.date)}
        />
        <FieldError message={errors.date ? t(`expenseForm.errors.${errors.date}`) : undefined} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="note">{t("expenseForm.note")}</Label>
        <Textarea
          id="note"
          placeholder={t("expenseForm.notePlaceholder")}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </div>

      <Button className="w-full sm:w-auto" type="submit" disabled={isSaving || categories.length === 0}>
        {isSaving ? (
          <LoaderCircle aria-label={t("common.saving")} className="h-4 w-4 animate-spin" role="status" />
        ) : (
          <Save className="h-4 w-4" />
        )}
        {submitLabel}
      </Button>
    </form>
  );
}
