import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Check, ChevronDown, LoaderCircle, Pencil, Plus, Trash2, X } from "lucide-react";
import { Link } from "react-router-dom";

import { Alert } from "../components/ui/Alert";
import { Button, ButtonChild } from "../components/ui/Button";
import { Card, CardContent, CardHeader } from "../components/ui/Card";
import { FieldError, Input, Label, Select, Textarea } from "../components/ui/Field";
import { getCategoryDisplayLabel, getCategoryLabel } from "../lib/categories";
import {
  createRecurringExpense,
  deleteRecurringExpense,
  listCategories,
  listRecurringExpenses,
  updateRecurringExpense,
} from "../lib/db";
import { createId } from "../lib/id";
import { formatMoney } from "../lib/money";
import type { Category, RecurringExpense } from "../types";
import {
  type RecurringExpenseFormErrors,
  type RecurringExpenseFormValues,
  validateRecurringExpenseForm,
} from "./recurringExpenseFormModel";
import { centsToAmountInput } from "./expenseFormModel";

type LoadState = "loading" | "ready" | "error";

const initialFormValues: RecurringExpenseFormValues = {
  amount: "",
  categoryId: "",
  recurrence: "monthly",
  month: "",
  note: "",
};

function initialFormValuesForCategories(categories: Category[]): RecurringExpenseFormValues {
  return {
    ...initialFormValues,
    categoryId: categories.find((category) => !category.isHidden)?.id ?? "",
  };
}

export function RecurringExpensesSettingsPage() {
  const { i18n, t } = useTranslation();
  const [recurringExpenses, setRecurringExpenses] = useState<RecurringExpense[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [formValues, setFormValues] = useState<RecurringExpenseFormValues>(initialFormValues);
  const [formErrors, setFormErrors] = useState<RecurringExpenseFormErrors>({});
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState("");
  const [pendingAction, setPendingAction] = useState<string | null>(null);

  const monthFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(i18n.language === "it" ? "it-IT" : "en-US", {
        month: "long",
      }),
    [i18n.language]
  );
  const selectedRecurrence = formValues.recurrence;
  const selectableCategories = useMemo(() => {
    if (!editingExpenseId) {
      return categories.filter((category) => !category.isHidden);
    }

    return categories.filter(
      (category) => !category.isHidden || category.id === formValues.categoryId
    );
  }, [categories, editingExpenseId, formValues.categoryId]);

  const loadRecords = useCallback(() => {
    setLoadState("loading");

    return Promise.all([listRecurringExpenses(), listCategories()])
      .then(([expenseRecords, categoryRecords]) => {
        setRecurringExpenses(expenseRecords);
        setCategories(categoryRecords);
        setLoadState("ready");
      })
      .catch(() => {
        setRecurringExpenses([]);
        setCategories([]);
        setLoadState("error");
      });
  }, []);

  useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

  useEffect(() => {
    if (editingExpenseId || formValues.categoryId) {
      return;
    }

    const firstActiveCategory = categories.find((category) => !category.isHidden);

    if (!firstActiveCategory) {
      return;
    }

    setFormValues((current) => ({
      ...current,
      categoryId: firstActiveCategory.id,
    }));
  }, [categories, editingExpenseId, formValues.categoryId]);

  function updateField(field: keyof RecurringExpenseFormValues, value: string) {
    setFormValues((current) => ({
      ...current,
      [field]: value,
      ...(field === "recurrence" && value === "monthly" ? { month: "" } : null),
    }));
  }

  function resetForm() {
    setFormValues(initialFormValuesForCategories(categories));
    setFormErrors({});
    setEditingExpenseId(null);
  }

  function startEdit(expense: RecurringExpense) {
    setEditingExpenseId(expense.id);
    setSaveError("");
    setFormErrors({});
    setFormValues({
      amount: centsToAmountInput(expense.amountCents),
      categoryId: expense.categoryId,
      recurrence: expense.recurrence,
      month: expense.month ? String(expense.month) : "",
      note: expense.note,
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (pendingAction) {
      return;
    }

    const result = validateRecurringExpenseForm(formValues);
    setFormErrors(result.errors);
    setSaveError("");

    if (!result.values) {
      return;
    }

    const now = new Date().toISOString();
    const existingExpense = editingExpenseId
      ? recurringExpenses.find((expense) => expense.id === editingExpenseId)
      : undefined;
    const nextExpense: RecurringExpense = {
      id: existingExpense?.id ?? createId(),
      amountCents: result.values.amountCents,
      categoryId: result.values.categoryId,
      note: result.values.note,
      recurrence: result.values.recurrence,
      month: result.values.month,
      createdAt: existingExpense?.createdAt ?? now,
      updatedAt: now,
    };

    setPendingAction(editingExpenseId ? `save:${editingExpenseId}` : "create");

    try {
      if (editingExpenseId) {
        await updateRecurringExpense(nextExpense);
      } else {
        await createRecurringExpense(nextExpense);
      }

      resetForm();
      await loadRecords();
    } catch {
      setSaveError(t("recurringExpenses.errors.save"));
    } finally {
      setPendingAction(null);
    }
  }

  async function handleDelete(expense: RecurringExpense) {
    setSaveError("");

    if (!window.confirm(t("recurringExpenses.deleteConfirm"))) {
      return;
    }

    setPendingAction(`delete:${expense.id}`);

    try {
      await deleteRecurringExpense(expense.id);

      if (editingExpenseId === expense.id) {
        resetForm();
      }

      await loadRecords();
    } catch {
      setSaveError(t("recurringExpenses.errors.delete"));
    } finally {
      setPendingAction(null);
    }
  }

  function renderRecurrenceLabel(expense: RecurringExpense) {
    if (expense.recurrence === "monthly") {
      return t("recurringExpenses.monthly");
    }

    return t("recurringExpenses.yearlyInMonth", {
      month: monthFormatter.format(new Date(2026, (expense.month ?? 1) - 1, 1)),
    });
  }

  return (
    <div className="flex flex-1 flex-col gap-5">
      <header className="flex items-center justify-between gap-3">
        <ButtonChild
          className="px-3"
          variant="ghost"
          child={
            <Link aria-label={t("settings.backToSettings")} to="/settings">
              <ArrowLeft className="h-4 w-4" />
              <span>{t("common.settings")}</span>
            </Link>
          }
        />
      </header>

      <Card>
        <CardHeader>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{t("settings.title")}</p>
          <h1 className="text-xl font-semibold tracking-normal sm:text-2xl">{t("recurringExpenses.title")}</h1>
          <p className="text-sm leading-6 text-muted-foreground">{t("recurringExpenses.description")}</p>
        </CardHeader>
        <CardContent>
          {loadState === "loading" ? (
            <div className="rounded-md border border-dashed border-border-strong bg-surface-muted px-4 py-10 text-center text-sm font-medium text-muted-foreground">
              {t("recurringExpenses.loading")}
            </div>
          ) : null}

          {loadState === "error" ? <Alert>{t("recurringExpenses.errors.load")}</Alert> : null}

          {loadState === "ready" ? (
            <div className="space-y-8">
              {saveError ? <Alert>{saveError}</Alert> : null}

              <form className="space-y-5" onSubmit={handleSubmit} noValidate>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="recurring-amount">{t("expenseForm.amount")}</Label>
                    <Input
                      className="font-number"
                      id="recurring-amount"
                      inputMode="decimal"
                      placeholder={t("expenseForm.amountPlaceholder")}
                      value={formValues.amount}
                      onChange={(event) => updateField("amount", event.target.value)}
                      aria-invalid={Boolean(formErrors.amount)}
                    />
                    <FieldError
                      message={
                        formErrors.amount
                          ? t(`recurringExpenses.errors.${formErrors.amount}`)
                          : undefined
                      }
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="recurring-category">{t("expenseForm.category")}</Label>
                    <div className="relative">
                      <Select
                        className="appearance-none pr-11"
                        id="recurring-category"
                        value={formValues.categoryId}
                        onChange={(event) => updateField("categoryId", event.target.value)}
                        aria-invalid={Boolean(formErrors.categoryId)}
                      >
                        {selectableCategories.map((category) => {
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
                    <FieldError
                      message={
                        formErrors.categoryId
                          ? t(`recurringExpenses.errors.${formErrors.categoryId}`)
                          : undefined
                      }
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="recurrence">{t("recurringExpenses.recurrence")}</Label>
                    <div className="relative">
                      <Select
                        className="appearance-none pr-11"
                        id="recurrence"
                        value={formValues.recurrence}
                        onChange={(event) => updateField("recurrence", event.target.value)}
                        aria-invalid={Boolean(formErrors.recurrence)}
                      >
                        <option value="monthly">{t("recurringExpenses.monthly")}</option>
                        <option value="yearly">{t("recurringExpenses.yearly")}</option>
                      </Select>
                      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-foreground" aria-hidden="true" />
                    </div>
                    <FieldError
                      message={
                        formErrors.recurrence
                          ? t(`recurringExpenses.errors.${formErrors.recurrence}`)
                          : undefined
                      }
                    />
                  </div>

                  {selectedRecurrence === "yearly" ? (
                    <div className="space-y-2">
                      <Label htmlFor="recurring-month">{t("recurringExpenses.month")}</Label>
                      <div className="relative">
                        <Select
                          className="appearance-none pr-11"
                          id="recurring-month"
                          value={formValues.month}
                          onChange={(event) => updateField("month", event.target.value)}
                          aria-invalid={Boolean(formErrors.month)}
                        >
                          <option value="">{t("recurringExpenses.chooseMonth")}</option>
                          {Array.from({ length: 12 }, (_, index) => index + 1).map((month) => (
                            <option key={month} value={month}>
                              {monthFormatter.format(new Date(2026, month - 1, 1))}
                            </option>
                          ))}
                        </Select>
                        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-foreground" aria-hidden="true" />
                      </div>
                      <FieldError
                        message={
                          formErrors.month
                            ? t(`recurringExpenses.errors.${formErrors.month}`)
                            : undefined
                        }
                      />
                    </div>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="recurring-note">{t("expenseForm.note")}</Label>
                  <Textarea
                    id="recurring-note"
                    placeholder={t("expenseForm.notePlaceholder")}
                    value={formValues.note}
                    onChange={(event) => updateField("note", event.target.value)}
                  />
                </div>

                <div className="flex flex-col items-end gap-2 sm:flex-row sm:justify-end">
                  <Button type="submit" disabled={Boolean(pendingAction) || selectableCategories.length === 0}>
                    {pendingAction === "create" || pendingAction === `save:${editingExpenseId}` ? (
                      <LoaderCircle className="h-4 w-4 animate-spin" />
                    ) : editingExpenseId ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                    {editingExpenseId ? t("recurringExpenses.saveChanges") : t("recurringExpenses.add")}
                  </Button>
                  {editingExpenseId ? (
                    <Button variant="secondary" onClick={resetForm} disabled={Boolean(pendingAction)}>
                      <X className="h-4 w-4" />
                      {t("common.cancel")}
                    </Button>
                  ) : null}
                </div>
              </form>

              <section>
                <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {t("recurringExpenses.existing")}
                </h2>
                {recurringExpenses.length > 0 ? (
                  <ul className="mt-3 divide-y divide-border">
                    {recurringExpenses.map((expense) => {
                      const categoryLabel = getCategoryLabel(expense.categoryId, categories, t);
                      const isDeleting = pendingAction === `delete:${expense.id}`;

                      return (
                        <li
                          key={expense.id}
                          className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="break-words font-medium text-foreground">
                              {categoryLabel}
                            </p>
                            <p className="mt-1 text-sm text-muted-foreground">
                              <span className="font-number">{formatMoney(expense.amountCents)}</span>
                              {" · "}
                              {renderRecurrenceLabel(expense)}
                            </p>
                            {expense.note ? (
                              <p className="mt-1 break-words text-sm text-foreground">{expense.note}</p>
                            ) : null}
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <Button
                              className="px-3"
                              variant="secondary"
                              onClick={() => startEdit(expense)}
                              disabled={Boolean(pendingAction)}
                            >
                              <Pencil className="h-4 w-4" />
                              {t("recurringExpenses.edit")}
                            </Button>
                            <Button
                              className="px-3"
                              variant="secondary"
                              onClick={() => void handleDelete(expense)}
                              disabled={Boolean(pendingAction)}
                            >
                              {isDeleting ? (
                                <LoaderCircle className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                              {t("recurringExpenses.delete")}
                            </Button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="mt-3 rounded-md border border-dashed border-border-strong bg-surface-muted px-4 py-6 text-center text-sm font-medium text-muted-foreground">
                    {t("recurringExpenses.empty")}
                  </p>
                )}
              </section>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
