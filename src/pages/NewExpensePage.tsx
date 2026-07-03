import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import { Alert } from "../components/ui/Alert";
import { ButtonChild } from "../components/ui/Button";
import { Card, CardContent, CardHeader } from "../components/ui/Card";
import { createExpense, createPlannedExpense, listActiveCategories } from "../lib/db";
import { currentMonthKey, isValidMonthKey, todayIsoDate } from "../lib/date";
import { createId } from "../lib/id";
import type { Category, Expense, PlannedExpense } from "../types";
import { ExpenseForm } from "./ExpenseForm";
import { PlannedExpenseForm } from "./PlannedExpenseForm";
import type { ValidExpenseFormValues, ValidPlannedExpenseFormValues } from "./expenseFormModel";

type LoadState = "loading" | "ready" | "error";

export function NewExpensePage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const returnMonth = searchParams.get("fromMonth");
  const plannedMonth = isValidMonthKey(returnMonth) && returnMonth > currentMonthKey()
    ? returnMonth
    : null;
  const [saveError, setSaveError] = useState("");
  const [showSaveSuccess, setShowSaveSuccess] = useState(false);
  const [saveSuccessKey, setSaveSuccessKey] = useState(0);
  const [formResetKey, setFormResetKey] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");

  const listHref = useMemo(() => {
    if (isValidMonthKey(returnMonth)) {
      return `/expenses?month=${returnMonth}`;
    }

    return "/expenses";
  }, [returnMonth]);

  useEffect(() => {
    let isCurrent = true;

    setLoadState("loading");

    listActiveCategories()
      .then((items) => {
        if (!isCurrent) {
          return;
        }

        setCategories(items);
        setLoadState("ready");
      })
      .catch(() => {
        if (!isCurrent) {
          return;
        }

        setCategories([]);
        setLoadState("error");
      });

    return () => {
      isCurrent = false;
    };
  }, []);

  useEffect(() => {
    if (!showSaveSuccess) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setShowSaveSuccess(false);
    }, 2500);

    return () => window.clearTimeout(timeoutId);
  }, [showSaveSuccess, saveSuccessKey]);

  async function handleSubmit(values: ValidExpenseFormValues) {
    setSaveError("");
    setShowSaveSuccess(false);
    setIsSaving(true);

    try {
      const timestamp = new Date().toISOString();

      await createExpense({
        id: createId(),
        amountCents: values.amountCents,
        categoryId: values.categoryId,
        date: values.date,
        note: values.note,
        createdAt: timestamp,
      } satisfies Expense);

      setFormResetKey((current) => current + 1);
      setShowSaveSuccess(true);
      setSaveSuccessKey((current) => current + 1);
    } catch {
      setShowSaveSuccess(false);
      setSaveError(t("expenses.saveError"));
    } finally {
      setIsSaving(false);
    }
  }

  async function handlePlannedSubmit(values: ValidPlannedExpenseFormValues) {
    if (!plannedMonth) {
      return;
    }

    setSaveError("");
    setShowSaveSuccess(false);
    setIsSaving(true);

    try {
      const timestamp = new Date().toISOString();

      await createPlannedExpense({
        id: createId(),
        amountCents: values.amountCents,
        categoryId: values.categoryId,
        plannedMonth,
        note: values.note,
        createdAt: timestamp,
      } satisfies PlannedExpense);

      setFormResetKey((current) => current + 1);
      setShowSaveSuccess(true);
      setSaveSuccessKey((current) => current + 1);
    } catch {
      setShowSaveSuccess(false);
      setSaveError(t("expenses.saveError"));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-5">
      <header className="flex items-center justify-between gap-3">
        <ButtonChild
          className="px-3"
          variant="ghost"
          child={
            <Link aria-label={t("settings.backToExpenses")} to={listHref}>
              <ArrowLeft className="h-4 w-4" />
              <span>{t("common.expenses")}</span>
            </Link>
          }
        />
      </header>

      <Card>
        <CardHeader>
          <p className="text-sm font-medium text-muted-foreground">
            {plannedMonth ? t("expenses.newPlannedExpense") : t("expenses.newExpense")}
          </p>
          <h1 className="text-xl font-semibold tracking-normal sm:text-2xl">
            {plannedMonth ? t("expenses.planFamilyExpense") : t("expenses.addFamilyExpense")}
          </h1>
        </CardHeader>
        <CardContent>
          {loadState === "loading" ? (
            <div className="rounded-md border border-dashed border-border-strong bg-surface-muted px-4 py-10 text-center text-sm text-muted-foreground">
              {t("categories.loading")}
            </div>
          ) : null}

          {loadState === "error" ? (
            <Alert>{t("categories.errors.load")}</Alert>
          ) : null}

          {loadState === "ready" && categories.length === 0 ? (
            <div className="rounded-md border border-dashed border-border-strong bg-surface-muted px-4 py-10 text-center">
              <p className="font-medium text-foreground">{t("expenses.noActiveCategories")}</p>
              <p className="mt-1 text-sm text-muted-foreground">{t("expenses.noActiveCategoriesDescription")}</p>
              <ButtonChild
                className="mt-5"
                variant="secondary"
                child={<Link to="/settings/categories">{t("expenses.manageCategories")}</Link>}
              />
            </div>
          ) : null}

          {loadState === "ready" && categories.length > 0 && plannedMonth ? (
            <PlannedExpenseForm
              categories={categories}
              initialValues={{
                amount: "",
                categoryId: categories[0]?.id ?? "",
                note: "",
              }}
              isSaving={isSaving}
              resetKey={formResetKey}
              submitLabel={t("expenses.savePlannedExpense")}
              onSubmit={handlePlannedSubmit}
            />
          ) : null}

          {loadState === "ready" && categories.length > 0 && !plannedMonth ? (
            <>
              <ExpenseForm
                categories={categories}
                initialValues={{
                  amount: "",
                  categoryId: categories[0]?.id ?? "",
                  date: todayIsoDate(),
                  note: "",
                }}
                isSaving={isSaving}
                resetKey={formResetKey}
                submitLabel={t("expenses.saveExpense")}
                onSubmit={handleSubmit}
              />
            </>
          ) : null}
        </CardContent>
      </Card>

      {saveError || showSaveSuccess ? (
        <div className="fixed bottom-4 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2 sm:bottom-6 sm:right-6">
          {saveError ? <Alert className="toast-enter">{saveError}</Alert> : null}
          {showSaveSuccess ? (
            <Alert key={saveSuccessKey} className="toast-lifecycle" variant="success">
              {plannedMonth ? t("expenses.plannedExpenseAdded") : t("expenses.expenseAdded")}
            </Alert>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
