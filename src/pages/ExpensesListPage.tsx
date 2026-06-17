import { ChevronLeft, ChevronRight, Pencil, Plus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { Alert } from "../components/ui/Alert";
import { Button, ButtonChild } from "../components/ui/Button";
import { Card, CardContent, CardHeader } from "../components/ui/Card";
import { getCategoryName } from "../lib/categories";
import { getMonthRange, currentMonthKey, formatMonthLabel, isValidMonthKey, shiftMonth } from "../lib/date";
import { listExpensesForMonth } from "../lib/db";
import { formatMoney } from "../lib/money";
import type { Expense } from "../types";

type LoadState = "loading" | "ready" | "error";

export function ExpensesListPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const selectedMonth = isValidMonthKey(searchParams.get("month"))
    ? searchParams.get("month")!
    : currentMonthKey();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");

  useEffect(() => {
    let isCurrent = true;
    const { startDate, nextMonthDate } = getMonthRange(selectedMonth);

    setLoadState("loading");

    listExpensesForMonth(startDate, nextMonthDate)
      .then((items) => {
        if (!isCurrent) {
          return;
        }

        setExpenses(items);
        setLoadState("ready");
      })
      .catch(() => {
        if (!isCurrent) {
          return;
        }

        setExpenses([]);
        setLoadState("error");
      });

    return () => {
      isCurrent = false;
    };
  }, [selectedMonth]);

  const totalCents = useMemo(
    () => expenses.reduce((total, expense) => total + expense.amountCents, 0),
    [expenses]
  );

  function goToMonth(monthKey: string) {
    navigate(`/expenses?month=${monthKey}`);
  }

  return (
    <div className="flex flex-1 flex-col gap-5">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Family Expenses</p>
          <h1 className="text-3xl font-semibold tracking-normal">Monthly overview</h1>
        </div>
        <ButtonChild
          child={
            <Link to={`/expenses/new?fromMonth=${selectedMonth}`}>
            <Plus className="h-4 w-4" />
            Add expense
            </Link>
          }
        />
      </header>

      <Card>
        <CardHeader className="gap-4 sm:flex sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
          <div className="flex items-center justify-between gap-3">
            <Button
              className="px-3"
              variant="secondary"
              aria-label="Previous month"
              onClick={() => goToMonth(shiftMonth(selectedMonth, -1))}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="min-w-40 text-center text-lg font-semibold capitalize">
              {formatMonthLabel(selectedMonth)}
            </div>
            <Button
              className="px-3"
              variant="secondary"
              aria-label="Next month"
              onClick={() => goToMonth(shiftMonth(selectedMonth, 1))}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <div className="rounded-md bg-muted px-4 py-3 text-right">
            <p className="text-xs font-medium uppercase text-muted-foreground">Month total</p>
            <p className="text-2xl font-semibold">{formatMoney(totalCents)}</p>
          </div>
        </CardHeader>

        <CardContent>
          {loadState === "loading" ? (
            <div className="rounded-md border border-dashed border-border bg-muted/40 px-4 py-10 text-center text-sm text-muted-foreground">
              Loading expenses...
            </div>
          ) : null}

          {loadState === "error" ? (
            <Alert>Expenses could not be loaded from this browser.</Alert>
          ) : null}

          {loadState === "ready" && expenses.length === 0 ? (
            <div className="rounded-md border border-dashed border-border bg-muted/40 px-4 py-10 text-center">
              <p className="font-medium">No expenses for this month</p>
              <p className="mt-1 text-sm text-muted-foreground">Add the first expense when something comes up.</p>
            </div>
          ) : null}

          {loadState === "ready" && expenses.length > 0 ? (
            <ul className="divide-y divide-border">
              {expenses.map((expense) => (
                <li key={expense.id} className="flex gap-4 py-4">
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                      <p className="font-medium">{getCategoryName(expense.categoryId)}</p>
                      <p className="text-sm text-muted-foreground">{expense.date}</p>
                    </div>
                    {expense.note ? (
                      <p className="break-words text-sm text-muted-foreground">{expense.note}</p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center justify-end gap-2">
                    <p className="text-right font-semibold">{formatMoney(expense.amountCents)}</p>
                    <ButtonChild
                      className="h-9 w-9 min-w-9 px-0"
                      variant="secondary"
                      child={
                        <Link
                          aria-label={`Edit expense ${getCategoryName(expense.categoryId)} on ${expense.date}`}
                          to={`/expenses/${expense.id}/edit?fromMonth=${selectedMonth}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Link>
                      }
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
