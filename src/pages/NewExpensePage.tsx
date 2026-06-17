import { ArrowLeft } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { Alert } from "../components/ui/Alert";
import { ButtonChild } from "../components/ui/Button";
import { Card, CardContent, CardHeader } from "../components/ui/Card";
import { predefinedCategories } from "../lib/categories";
import { createExpense } from "../lib/db";
import { monthKeyFromIsoDate, todayIsoDate } from "../lib/date";
import { createId } from "../lib/id";
import { ExpenseForm } from "./ExpenseForm";
import type { ValidExpenseFormValues } from "./expenseFormModel";

export function NewExpensePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const returnMonth = searchParams.get("fromMonth");
  const [saveError, setSaveError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const listHref = useMemo(() => {
    if (returnMonth && /^\d{4}-(0[1-9]|1[0-2])$/.test(returnMonth)) {
      return `/expenses?month=${returnMonth}`;
    }

    return "/expenses";
  }, [returnMonth]);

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
          {saveError ? <Alert className="mb-5">{saveError}</Alert> : null}
          <ExpenseForm
            initialValues={{
              amount: "",
              categoryId: predefinedCategories[0]?.id ?? "",
              date: todayIsoDate(),
              note: "",
            }}
            isSaving={isSaving}
            submitLabel="Save expense"
            onSubmit={handleSubmit}
          />
        </CardContent>
      </Card>
    </div>
  );
}
