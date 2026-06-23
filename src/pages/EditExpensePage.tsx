import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, LoaderCircle, Trash2 } from "lucide-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";

import { Alert } from "../components/ui/Alert";
import { Button, ButtonChild } from "../components/ui/Button";
import { Card, CardContent, CardHeader } from "../components/ui/Card";
import { deleteExpense, getExpense, listCategories, updateExpense } from "../lib/db";
import { isValidMonthKey, monthKeyFromIsoDate } from "../lib/date";
import type { Category, Expense } from "../types";
import { ExpenseForm } from "./ExpenseForm";
import { centsToAmountInput, type ValidExpenseFormValues } from "./expenseFormModel";

type LoadState = "loading" | "ready" | "missing" | "error";

export function EditExpensePage() {
  const { t } = useTranslation();
  const { expenseId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const fromMonth = searchParams.get("fromMonth");
  const [expense, setExpense] = useState<Expense | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [saveError, setSaveError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  const listHref = useMemo(() => {
    if (isValidMonthKey(fromMonth)) {
      return `/expenses?month=${fromMonth}`;
    }

    return "/expenses";
  }, [fromMonth]);

  useEffect(() => {
    let isCurrent = true;

    if (!expenseId) {
      setExpense(null);
      setLoadState("missing");
      return;
    }

    setLoadState("loading");
    setExpense(null);
    setCategories([]);

    Promise.all([getExpense(expenseId), listCategories()])
      .then(([record, categoryRecords]) => {
        if (!isCurrent) {
          return;
        }

        if (!record) {
          setExpense(null);
          setLoadState("missing");
          return;
        }

        setExpense(record);
        setCategories(categoryRecords);
        setLoadState("ready");
      })
      .catch(() => {
        if (!isCurrent) {
          return;
        }

        setExpense(null);
        setLoadState("error");
      });

    return () => {
      isCurrent = false;
    };
  }, [expenseId]);

  async function handleSubmit(values: ValidExpenseFormValues) {
    if (!expense) {
      return;
    }

    setSaveError("");
    setIsSaving(true);

    try {
      const updatedExpense: Expense = {
        ...expense,
        amountCents: values.amountCents,
        categoryId: values.categoryId,
        date: values.date,
        note: values.note,
        updatedAt: new Date().toISOString(),
      };

      await updateExpense(updatedExpense);
      navigate(`/expenses?month=${monthKeyFromIsoDate(values.date)}`);
    } catch {
      setSaveError(t("expenses.updateError"));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!expense) {
      return;
    }

    setDeleteError("");
    setIsDeleting(true);

    try {
      await deleteExpense(expense.id);
      navigate(listHref);
    } catch {
      setDeleteError(t("expenses.deleteError"));
    } finally {
      setIsDeleting(false);
    }
  }

  const selectableCategories = useMemo(() => {
    if (!expense) {
      return categories.filter((category) => !category.isHidden);
    }

    return categories.filter(
      (category) => !category.isHidden || category.id === expense.categoryId
    );
  }, [categories, expense]);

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
          <p className="text-sm font-medium text-muted-foreground">{t("expenses.editExpense")}</p>
          <h1 className="text-xl font-semibold tracking-normal sm:text-2xl">{t("expenses.updateFamilyExpense")}</h1>
        </CardHeader>
        <CardContent>
          {loadState === "loading" ? (
            <div className="rounded-md border border-dashed border-border-strong bg-surface-muted px-4 py-10 text-center text-sm text-muted-foreground">
              {t("expenses.loadingExpense")}
            </div>
          ) : null}

          {loadState === "error" ? (
            <Alert>{t("expenses.loadExpenseError")}</Alert>
          ) : null}

          {loadState === "missing" ? (
            <div className="rounded-md border border-dashed border-border-strong bg-surface-muted px-4 py-10 text-center">
              <p className="font-medium text-foreground">{t("expenses.notFoundTitle")}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("expenses.notFoundDescription")}
              </p>
              <ButtonChild
                className="mt-5"
                variant="secondary"
                child={<Link to={listHref}>{t("expenses.returnToExpenses")}</Link>}
              />
            </div>
          ) : null}

          {loadState === "ready" && expense ? (
            <>
              {saveError ? <Alert className="mb-5">{saveError}</Alert> : null}
              <ExpenseForm
                categories={selectableCategories}
                initialValues={{
                  amount: centsToAmountInput(expense.amountCents),
                  categoryId: expense.categoryId,
                  date: expense.date,
                  note: expense.note,
                }}
                isSaving={isSaving}
                submitLabel={t("expenses.saveChanges")}
                onSubmit={handleSubmit}
              />
              <div className="mt-8 border-t border-border pt-5">
                <div className="rounded-md border border-destructive-border bg-destructive-muted p-4 text-sm text-foreground">
                  <p className="font-medium text-destructive">{t("expenses.delete.title")}</p>
                  <p className="mt-1 text-muted-foreground">
                    {t("expenses.delete.description")}
                  </p>
                  {deleteError ? <Alert className="mt-4">{deleteError}</Alert> : null}
                  {isConfirmingDelete ? (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setIsConfirmingDelete(false);
                          setDeleteError("");
                        }}
                        disabled={isDeleting}
                      >
                        {t("expenses.delete.cancel")}
                      </Button>
                      <Button
                        variant="danger"
                        onClick={handleDelete}
                        disabled={isDeleting}
                      >
                        {isDeleting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                        {isDeleting ? t("expenses.delete.deleting") : t("expenses.delete.permanent")}
                      </Button>
                    </div>
                  ) : (
                    <Button
                      className="mt-4"
                      variant="danger"
                      aria-label={t("expenses.delete.title")}
                      onClick={() => setIsConfirmingDelete(true)}
                      disabled={isDeleting}
                    >
                      <Trash2 className="h-4 w-4" />
                      {t("expenses.delete.button")}
                    </Button>
                  )}
                </div>
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
