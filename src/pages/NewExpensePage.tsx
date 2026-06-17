import { ArrowLeft } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { Alert } from "../components/ui/Alert";
import { ButtonChild } from "../components/ui/Button";
import { Card, CardContent, CardHeader } from "../components/ui/Card";
import { createExpense, listActiveCategories } from "../lib/db";
import { monthKeyFromIsoDate, todayIsoDate } from "../lib/date";
import { createId } from "../lib/id";
import type { Category } from "../types";
import { ExpenseForm } from "./ExpenseForm";
import type { ValidExpenseFormValues } from "./expenseFormModel";

type LoadState = "loading" | "ready" | "error";

export function NewExpensePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const returnMonth = searchParams.get("fromMonth");
  const [saveError, setSaveError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");

  const listHref = useMemo(() => {
    if (returnMonth && /^\d{4}-(0[1-9]|1[0-2])$/.test(returnMonth)) {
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

  async function handleSubmit(values: ValidExpenseFormValues) {
    setSaveError("");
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
        updatedAt: timestamp,
      });

      navigate(`/expenses?month=${monthKeyFromIsoDate(values.date)}`);
    } catch {
      setSaveError("The expense could not be saved. Try again.");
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
            <Link aria-label="Back to expenses" to={listHref}>
            <ArrowLeft className="h-4 w-4" />
            <span>Expenses</span>
            </Link>
          }
        />
      </header>

      <Card>
        <CardHeader>
          <p className="text-sm font-medium text-muted-foreground">New expense</p>
          <h1 className="text-2xl font-semibold tracking-normal">Add family expense</h1>
        </CardHeader>
        <CardContent>
          {loadState === "loading" ? (
            <div className="rounded-md border border-dashed border-border bg-muted/40 px-4 py-10 text-center text-sm text-muted-foreground">
              Loading categories...
            </div>
          ) : null}

          {loadState === "error" ? (
            <Alert>Categories could not be loaded from this browser.</Alert>
          ) : null}

          {loadState === "ready" && categories.length === 0 ? (
            <div className="rounded-md border border-dashed border-border bg-muted/40 px-4 py-10 text-center">
              <p className="font-medium">No active categories</p>
              <p className="mt-1 text-sm text-muted-foreground">Restore or add a category before saving expenses.</p>
              <ButtonChild
                className="mt-5"
                variant="secondary"
                child={<Link to="/settings/categories">Manage categories</Link>}
              />
            </div>
          ) : null}

          {loadState === "ready" && categories.length > 0 ? (
            <>
              {saveError ? <Alert className="mb-5">{saveError}</Alert> : null}
              <ExpenseForm
                categories={categories}
                initialValues={{
                  amount: "",
                  categoryId: categories[0]?.id ?? "",
                  date: todayIsoDate(),
                  note: "",
                }}
                isSaving={isSaving}
                submitLabel="Save expense"
                onSubmit={handleSubmit}
              />
            </>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
