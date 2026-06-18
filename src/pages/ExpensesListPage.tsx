import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { Alert } from "../components/ui/Alert";
import { Button, ButtonChild } from "../components/ui/Button";
import { Card, CardContent, CardHeader } from "../components/ui/Card";
import {
  PixelChevronDown,
  PixelChevronLeft,
  PixelChevronRight,
  PixelPencil,
  PixelPlus,
  PixelSettings,
} from "../components/ui/PixelIcon";
import { getCategoryLabel } from "../lib/categories";
import { getMonthRange, currentMonthKey, formatMonthLabel, isValidMonthKey, shiftMonth } from "../lib/date";
import { listCategories, listExpensesForMonth, updateCategoryExpenseGroupCollapsed } from "../lib/db";
import { formatMoney } from "../lib/money";
import type { Category, Expense } from "../types";

type LoadState = "loading" | "ready" | "error";

type ExpenseCategoryGroup = {
  categoryId: string;
  label: string;
  subtotalCents: number;
  expenses: Expense[];
};

export function ExpensesListPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const selectedMonth = isValidMonthKey(searchParams.get("month"))
    ? searchParams.get("month")!
    : currentMonthKey();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [collapsedCategoryIds, setCollapsedCategoryIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    let isCurrent = true;
    const { startDate, nextMonthDate } = getMonthRange(selectedMonth);

    setLoadState("loading");

    Promise.all([listExpensesForMonth(startDate, nextMonthDate), listCategories()])
      .then(([items, categoryRecords]) => {
        if (!isCurrent) {
          return;
        }

        setExpenses(items);
        setCategories(categoryRecords);
        setCollapsedCategoryIds(
          new Set(
            categoryRecords
              .filter((category) => category.isExpenseGroupCollapsed)
              .map((category) => category.id)
          )
        );
        setLoadState("ready");
      })
      .catch(() => {
        if (!isCurrent) {
          return;
        }

        setExpenses([]);
        setCategories([]);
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
  const expenseGroups = useMemo<ExpenseCategoryGroup[]>(() => {
    const groupsByCategory = new Map<string, ExpenseCategoryGroup>();

    for (const expense of expenses) {
      const label = getCategoryLabel(expense.categoryId, categories);
      const existingGroup = groupsByCategory.get(expense.categoryId);

      if (existingGroup) {
        existingGroup.subtotalCents += expense.amountCents;
        existingGroup.expenses.push(expense);
      } else {
        groupsByCategory.set(expense.categoryId, {
          categoryId: expense.categoryId,
          label,
          subtotalCents: expense.amountCents,
          expenses: [expense],
        });
      }
    }

    return [...groupsByCategory.values()]
      .map((group) => ({
        ...group,
        expenses: [...group.expenses].sort((left, right) => {
          const dateComparison = right.date.localeCompare(left.date);

          if (dateComparison !== 0) {
            return dateComparison;
          }

          return right.createdAt.localeCompare(left.createdAt);
        }),
      }))
      .sort((left, right) => {
        const labelComparison = left.label.localeCompare(right.label);

        if (labelComparison !== 0) {
          return labelComparison;
        }

        return left.categoryId.localeCompare(right.categoryId);
      });
  }, [categories, expenses]);

  function goToMonth(monthKey: string) {
    navigate(`/expenses?month=${monthKey}`);
  }

  function setCategoryGroupCollapsed(categoryId: string, isCollapsed: boolean) {
    setCollapsedCategoryIds((current) => {
      const next = new Set(current);

      if (isCollapsed) {
        next.add(categoryId);
      } else {
        next.delete(categoryId);
      }

      return next;
    });
    setCategories((current) =>
      current.map((category) =>
        category.id === categoryId
          ? {
              ...category,
              isExpenseGroupCollapsed: isCollapsed,
            }
          : category
      )
    );
  }

  async function toggleCategoryGroup(categoryId: string) {
    const category = categories.find((item) => item.id === categoryId);
    const isCollapsed = collapsedCategoryIds.has(categoryId);
    const nextIsCollapsed = !isCollapsed;

    setCategoryGroupCollapsed(categoryId, nextIsCollapsed);

    if (!category) {
      return;
    }

    try {
      await updateCategoryExpenseGroupCollapsed(categoryId, nextIsCollapsed);
    } catch {
      setCategoryGroupCollapsed(categoryId, isCollapsed);
      setLoadState("error");
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-5">
      <header className="flex flex-col gap-1">
        <p className="font-arcade text-[0.62rem] uppercase text-primary">Family Expenses</p>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Button
              className="px-3"
              variant="secondary"
              aria-label="Previous month"
              onClick={() => goToMonth(shiftMonth(selectedMonth, -1))}
            >
              <PixelChevronLeft className="h-4 w-4" />
            </Button>
            <h1 className="font-arcade min-w-44 text-center text-xl capitalize tracking-normal sm:text-2xl">
              {formatMonthLabel(selectedMonth)}
            </h1>
            <Button
              className="px-3"
              variant="secondary"
              aria-label="Next month"
              onClick={() => goToMonth(shiftMonth(selectedMonth, 1))}
            >
              <PixelChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <ButtonChild
              variant="secondary"
              child={
                <Link to="/settings">
                  <PixelSettings className="h-4 w-4" />
                  Settings
                </Link>
              }
            />
            <ButtonChild
              child={
                <Link to={`/expenses/new?fromMonth=${selectedMonth}`}>
                  <PixelPlus className="h-4 w-4" />
                  Add expense
                </Link>
              }
            />
          </div>
        </div>
      </header>

      <Card>
        <CardHeader className="sm:flex sm:flex-row sm:items-center sm:justify-end sm:space-y-0">
          <div className="arcade-panel rounded-sm border-2 border-border px-4 py-3 text-right">
            <p className="font-arcade text-[0.58rem] uppercase text-primary">Month total</p>
            <p className="text-2xl font-bold text-foreground">{formatMoney(totalCents)}</p>
          </div>
        </CardHeader>

        <CardContent>
          {loadState === "loading" ? (
            <div className="rounded-sm border-2 border-dashed border-border bg-muted/40 px-4 py-10 text-center text-sm font-bold text-muted-foreground">
              Loading expenses...
            </div>
          ) : null}

          {loadState === "error" ? (
            <Alert>Expenses could not be loaded from this browser.</Alert>
          ) : null}

          {loadState === "ready" && expenses.length === 0 ? (
            <div className="rounded-sm border-2 border-dashed border-border bg-muted/40 px-4 py-10 text-center">
              <p className="font-medium">No expenses for this month</p>
              <p className="mt-1 text-sm text-muted-foreground">Add the first expense when something comes up.</p>
            </div>
          ) : null}

          {loadState === "ready" && expenses.length > 0 ? (
            <div className="space-y-6">
              {expenseGroups.map((group) => (
                <section key={group.categoryId} aria-labelledby={`expense-category-${group.categoryId}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-border pb-2">
                    <Button
                      className="h-auto justify-start px-2 py-1 text-base font-semibold"
                      variant="ghost"
                      aria-expanded={!collapsedCategoryIds.has(group.categoryId)}
                      aria-controls={`expense-category-items-${group.categoryId}`}
                      onClick={() => toggleCategoryGroup(group.categoryId)}
                    >
                      <PixelChevronDown
                        className={[
                          "h-4 w-4 transition-transform",
                          collapsedCategoryIds.has(group.categoryId) ? "-rotate-90" : "",
                        ].join(" ")}
                      />
                      <span id={`expense-category-${group.categoryId}`}>{group.label}</span>
                    </Button>
                    <p className="text-sm font-bold text-muted-foreground">
                      Category subtotal:{" "}
                      <span className="text-primary">{formatMoney(group.subtotalCents)}</span>
                    </p>
                  </div>
                  {!collapsedCategoryIds.has(group.categoryId) ? (
                    <ul id={`expense-category-items-${group.categoryId}`} className="divide-y divide-border/60">
                      {group.expenses.map((expense) => (
                        <li key={expense.id} className="flex gap-4 py-4">
                          <div className="flex min-w-0 flex-1 flex-col gap-1">
                            <p className="text-sm text-muted-foreground">{expense.date}</p>
                            {expense.note ? (
                              <p className="break-words text-sm text-muted-foreground">{expense.note}</p>
                            ) : null}
                          </div>
                          <div className="flex shrink-0 items-center justify-end gap-2">
                            <p className="text-right font-bold">{formatMoney(expense.amountCents)}</p>
                            <ButtonChild
                              className="h-9 w-9 min-w-9 shrink-0 px-0"
                              variant="secondary"
                              child={
                                <Link
                                  aria-label={`Edit expense ${group.label} on ${expense.date}`}
                                  to={`/expenses/${expense.id}/edit?fromMonth=${selectedMonth}`}
                                >
                                  <PixelPencil className="h-4 w-4 shrink-0" aria-hidden="true" />
                                </Link>
                              }
                            />
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </section>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
