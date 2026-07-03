import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { CalendarClock, ChevronDown, ChevronLeft, ChevronRight, Download, LoaderCircle, Pencil, Plus, Settings } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { Alert } from "../components/ui/Alert";
import { Button, ButtonChild } from "../components/ui/Button";
import { Card, CardContent } from "../components/ui/Card";
import { downloadBackupFile } from "../lib/backup";
import { getCategoryLabel } from "../lib/categories";
import { getMonthRange, currentMonthKey, formatExpenseDayLabel, formatMonthLabel, isValidMonthKey, shiftMonth, todayIsoDate } from "../lib/date";
import {
  createExpenseFromRecurringExpense,
  createExpenseFromPlannedExpense,
  getLastBackupDownloadedAt,
  getMonthlyBudgetCents,
  listCategories,
  listExpensesForMonth,
  listPlannedExpensesForMonth,
  listRecurringExpenses,
  updateCategoryExpenseGroupCollapsed,
} from "../lib/db";
import { createId } from "../lib/id";
import { formatMoney } from "../lib/money";
import type { Category, Expense, PlannedExpense, RecurringExpense } from "../types";

type LoadState = "loading" | "ready" | "error";

type ExpenseCategoryGroup = {
  categoryId: string;
  label: string;
  subtotalCents: number;
  expenses: Expense[];
};

function budgetComparisonLabel(
  totalCents: number,
  budgetCents: number,
  formatAmount: (amountCents: number) => string,
  t: ReturnType<typeof useTranslation>["t"]
) {
  const statusKey = totalCents > budgetCents
    ? "over"
    : totalCents === budgetCents
      ? "equal"
      : "under";

  return t(`expenses.budgetComparison.${statusKey}`, {
    actual: formatAmount(totalCents),
    budget: formatAmount(budgetCents),
  });
}

function BudgetComparisonChart({
  budgetCents,
  totalCents,
}: {
  budgetCents: number;
  totalCents: number;
}) {
  const { t } = useTranslation();
  const displayTotalCents = Math.max(0, totalCents);
  const maxCents = Math.max(displayTotalCents, budgetCents);
  const budgetWidth = `${(budgetCents / maxCents) * 100}%`;
  const actualWidth = `${(displayTotalCents / maxCents) * 100}%`;

  return (
    <div
      aria-label={budgetComparisonLabel(totalCents, budgetCents, formatMoney, t)}
      className="min-w-0 flex-1 text-left"
      role="img"
    >
      <p className="sr-only">{t("expenses.budgetComparison.label")}</p>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {t("expenses.budgetComparison.budget")}: <span className="font-number">{formatMoney(budgetCents)}</span>
      </p>
      <div aria-hidden="true" className="relative mt-[7px] h-[22px] overflow-hidden rounded-md bg-surface-muted">
        <div
          className="budget-target-bar absolute inset-y-0 left-0 rounded-md"
          data-testid="budget-bar"
          style={{ width: budgetWidth }}
        />
        <div
          className="budget-actual-bar absolute inset-y-0 left-0 rounded-md"
          data-testid="actual-bar"
          style={{ width: actualWidth }}
        />
      </div>
    </div>
  );
}

export function ExpensesListPage() {
  const { i18n, t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const selectedMonth = isValidMonthKey(searchParams.get("month"))
    ? searchParams.get("month")!
    : currentMonthKey();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [recurringExpenses, setRecurringExpenses] = useState<RecurringExpense[]>([]);
  const [plannedExpenses, setPlannedExpenses] = useState<PlannedExpense[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [collapsedCategoryIds, setCollapsedCategoryIds] = useState<Set<string>>(() => new Set());
  const [recurringExpenseError, setRecurringExpenseError] = useState("");
  const [plannedExpenseError, setPlannedExpenseError] = useState("");
  const [pendingRecurringExpenseId, setPendingRecurringExpenseId] = useState<string | null>(null);
  const [pendingPlannedExpenseId, setPendingPlannedExpenseId] = useState<string | null>(null);
  const [isDownloadingBackup, setIsDownloadingBackup] = useState(false);
  const [backupMessageKey, setBackupMessageKey] = useState("");
  const [backupErrorKey, setBackupErrorKey] = useState("");
  const [lastBackupDownloadedAt, setLastBackupDownloadedAtState] = useState<string | null>(null);
  const [monthlyBudgetCents, setMonthlyBudgetCents] = useState<number | null>(null);
  const currentMonth = currentMonthKey();

  const loadPageData = useCallback((isCurrent: () => boolean) => {
    const { startDate, nextMonthDate } = getMonthRange(selectedMonth);

    setLoadState("loading");

    return Promise.all([
      listExpensesForMonth(startDate, nextMonthDate),
      listRecurringExpenses(),
      listPlannedExpensesForMonth(selectedMonth),
      listCategories(),
    ])
      .then(([items, recurringRecords, plannedRecords, categoryRecords]) => {
        if (!isCurrent()) {
          return;
        }

        setExpenses(items);
        setRecurringExpenses(recurringRecords);
        setPlannedExpenses(plannedRecords);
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
        if (!isCurrent()) {
          return;
        }

        setExpenses([]);
        setRecurringExpenses([]);
        setPlannedExpenses([]);
        setCategories([]);
        setLoadState("error");
      });
  }, [selectedMonth]);

  useEffect(() => {
    let isCurrent = true;

    setRecurringExpenseError("");
    setPlannedExpenseError("");
    void loadPageData(() => isCurrent);

    return () => {
      isCurrent = false;
    };
  }, [loadPageData, selectedMonth]);

  useEffect(() => {
    let isCurrent = true;

    void getLastBackupDownloadedAt()
      .then((timestamp) => {
        if (isCurrent) {
          setLastBackupDownloadedAtState(timestamp ?? null);
        }
      })
      .catch(() => {
        if (isCurrent) {
          setLastBackupDownloadedAtState(null);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, []);

  useEffect(() => {
    let isCurrent = true;

    void getMonthlyBudgetCents()
      .then((amountCents) => {
        if (isCurrent) {
          setMonthlyBudgetCents(amountCents ?? null);
        }
      })
      .catch(() => {
        if (isCurrent) {
          setMonthlyBudgetCents(null);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, []);

  const totalCents = useMemo(
    () => expenses.reduce((total, expense) => total + expense.amountCents, 0),
    [expenses]
  );
  const language = i18n.language === "it" ? "it" : "en";
  const expenseGroups = useMemo<ExpenseCategoryGroup[]>(() => {
    const groupsByCategory = new Map<string, ExpenseCategoryGroup>();

    for (const expense of expenses) {
      const label = getCategoryLabel(expense.categoryId, categories, t);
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
  }, [categories, expenses, t]);
  const dueRecurringExpenses = useMemo(() => {
    const [, month] = selectedMonth.split("-").map(Number);

    return recurringExpenses.filter((recurringExpense) => {
      const isDue =
        recurringExpense.recurrence === "monthly" || recurringExpense.month === month;
      const hasActualExpense = expenses.some(
        (expense) =>
          expense.isRecurringExpense === true &&
          expense.recurringExpenseId === recurringExpense.id &&
          expense.recurringExpenseMonth === selectedMonth
      );

      return isDue && !hasActualExpense;
    });
  }, [expenses, recurringExpenses, selectedMonth]);
  const shouldShowRecurringExpenses = selectedMonth >= currentMonth && dueRecurringExpenses.length > 0;
  const canAddRecurringExpenses = selectedMonth === currentMonth;
  const visiblePlannedExpenses = selectedMonth >= currentMonth ? plannedExpenses : [];
  const shouldShowPlannedExpenses = visiblePlannedExpenses.length > 0;
  const canAddPlannedExpenses = selectedMonth === currentMonth;
  const primaryActionLabel = selectedMonth > currentMonth ? t("expenses.planExpense") : t("expenses.addExpense");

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

  async function handleAddRecurringExpense(recurringExpense: RecurringExpense) {
    setRecurringExpenseError("");
    setPendingRecurringExpenseId(recurringExpense.id);

    const timestamp = new Date().toISOString();
    const expense: Expense = {
      id: createId(),
      amountCents: recurringExpense.amountCents,
      categoryId: recurringExpense.categoryId,
      date: todayIsoDate(),
      note: recurringExpense.note,
      isRecurringExpense: true,
      recurringExpenseId: recurringExpense.id,
      recurringExpenseMonth: selectedMonth,
      createdAt: timestamp,
    };

    try {
      await createExpenseFromRecurringExpense(recurringExpense, expense);
      await loadPageData(() => true);
    } catch {
      setRecurringExpenseError(t("expenses.recurringAlreadyAddedError"));
    } finally {
      setPendingRecurringExpenseId(null);
    }
  }

  async function handleAddPlannedExpense(plannedExpense: PlannedExpense) {
    setPlannedExpenseError("");
    setPendingPlannedExpenseId(plannedExpense.id);

    const timestamp = new Date().toISOString();
    const expense: Expense = {
      id: createId(),
      amountCents: plannedExpense.amountCents,
      categoryId: plannedExpense.categoryId,
      date: todayIsoDate(),
      note: plannedExpense.note,
      createdAt: timestamp,
    };

    try {
      await createExpenseFromPlannedExpense(plannedExpense, expense);
      await loadPageData(() => true);
    } catch {
      setPlannedExpenseError(t("expenses.plannedAddError"));
    } finally {
      setPendingPlannedExpenseId(null);
    }
  }

  async function handleDownloadBackup() {
    setBackupMessageKey("");
    setBackupErrorKey("");
    setIsDownloadingBackup(true);

    try {
      const timestamp = await downloadBackupFile();

      setLastBackupDownloadedAtState(timestamp);
      setBackupMessageKey("expenses.backup.success");
    } catch {
      setBackupErrorKey("expenses.backup.error");
    } finally {
      setIsDownloadingBackup(false);
    }
  }

  function formatBackupDate(timestamp: string) {
    return new Intl.DateTimeFormat(i18n.language === "it" ? "it" : "en", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(timestamp));
  }

  return (
    <div className="flex flex-1 flex-col gap-5">
      <header className="flex flex-col gap-1">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{t("app.name")}</p>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex w-full items-center justify-between gap-3 sm:w-auto sm:justify-start">
            <Button
              className="h-11 w-11 !px-0"
              variant="subtle"
              aria-label={t("expenses.previousMonth")}
              onClick={() => goToMonth(shiftMonth(selectedMonth, -1))}
            >
              <ChevronLeft className="h-6 w-6" />
            </Button>
            <h1 className="min-w-0 flex-1 text-center text-xl font-semibold tracking-normal sm:min-w-44 sm:flex-none sm:text-2xl">
              {formatMonthLabel(selectedMonth, language)}
            </h1>
            <Button
              className="h-11 w-11 !px-0"
              variant="subtle"
              aria-label={t("expenses.nextMonth")}
              onClick={() => goToMonth(shiftMonth(selectedMonth, 1))}
            >
              <ChevronRight className="h-6 w-6" />
            </Button>
          </div>
          <div className="flex w-full gap-2 sm:w-auto">
            <ButtonChild
              className="h-11 w-11 !px-0"
              variant="subtle"
              child={
                <Link to="/settings" aria-label={t("common.settings")}>
                  <Settings className="h-6 w-6" />
                </Link>
              }
            />
            <ButtonChild
              className="flex-1 sm:flex-none"
              child={
                <Link to={`/expenses/new?fromMonth=${selectedMonth}`}>
                  <Plus className="h-4 w-4" />
                  {primaryActionLabel}
                </Link>
              }
            />
          </div>
        </div>
      </header>

      <div
        className={[
          "flex flex-col gap-4 rounded-lg border border-border-strong bg-background px-4 py-3 sm:flex-row sm:px-6",
          monthlyBudgetCents
            ? "items-stretch sm:items-start sm:justify-between sm:gap-5"
            : "items-end sm:items-center sm:justify-end",
        ].join(" ")}
      >
        <div className="shrink-0 text-right sm:order-last">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{t("expenses.monthTotal")}</p>
          <p className="font-number text-2xl font-semibold text-foreground">{formatMoney(totalCents)}</p>
        </div>
        {monthlyBudgetCents ? (
          <BudgetComparisonChart budgetCents={monthlyBudgetCents} totalCents={totalCents} />
        ) : null}
      </div>

      {loadState === "ready" && shouldShowPlannedExpenses ? (
        <Card>
          <CardContent className="pt-5 sm:pt-6">
            <section aria-labelledby="planned-expenses" className="space-y-4">
              <div>
                <h2 id="planned-expenses" className="text-base font-semibold tracking-normal text-foreground">
                  {t("expenses.plannedCardTitle")}
                </h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  {canAddPlannedExpenses
                    ? t("expenses.plannedCardDescription")
                    : t("expenses.futurePlannedDescription")}
                </p>
              </div>

              {plannedExpenseError ? <Alert>{plannedExpenseError}</Alert> : null}

              <ul className="divide-y divide-border">
                {visiblePlannedExpenses.map((plannedExpense) => {
                  const categoryLabel = getCategoryLabel(plannedExpense.categoryId, categories, t);
                  const isPending = pendingPlannedExpenseId === plannedExpense.id;

                  return (
                    <li key={plannedExpense.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="break-words font-medium text-foreground">{categoryLabel}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          <span className="font-number">{formatMoney(plannedExpense.amountCents)}</span>
                          {plannedExpense.note ? ` · ${plannedExpense.note}` : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center">
                        {canAddPlannedExpenses ? (
                          <Button
                            className="w-full sm:w-auto"
                            variant="secondary"
                            onClick={() => void handleAddPlannedExpense(plannedExpense)}
                            disabled={Boolean(pendingPlannedExpenseId)}
                          >
                            {isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CalendarClock className="h-4 w-4" />}
                            {t("expenses.plannedAddExpense")}
                          </Button>
                        ) : null}
                        <ButtonChild
                          className="h-11 w-11 shrink-0 !px-0"
                          variant="secondary"
                          child={
                            <Link
                              aria-label={t("expenses.editPlannedExpenseLabel", {
                                category: categoryLabel,
                              })}
                              to={`/planned-expenses/${plannedExpense.id}/edit?fromMonth=${selectedMonth}`}
                            >
                              <Pencil className="h-4 w-4 shrink-0" aria-hidden="true" />
                            </Link>
                          }
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          </CardContent>
        </Card>
      ) : null}

      {loadState === "ready" && shouldShowRecurringExpenses ? (
        <Card>
          <CardContent className="pt-5 sm:pt-6">
            <section aria-labelledby="due-recurring-expenses" className="space-y-4">
              <div>
                <h2 id="due-recurring-expenses" className="text-base font-semibold tracking-normal text-foreground">
                  {t("expenses.recurringCardTitle")}
                </h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  {canAddRecurringExpenses
                    ? t("expenses.recurringCardDescription")
                    : t("expenses.futureRecurringDescription")}
                </p>
              </div>

              {recurringExpenseError ? <Alert>{recurringExpenseError}</Alert> : null}

              <ul className="divide-y divide-border">
                {dueRecurringExpenses.map((recurringExpense) => {
                  const categoryLabel = getCategoryLabel(recurringExpense.categoryId, categories, t);
                  const isPending = pendingRecurringExpenseId === recurringExpense.id;

                  return (
                    <li key={recurringExpense.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="break-words font-medium text-foreground">{categoryLabel}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          <span className="font-number">{formatMoney(recurringExpense.amountCents)}</span>
                          {recurringExpense.note ? ` · ${recurringExpense.note}` : ""}
                        </p>
                      </div>
                      {canAddRecurringExpenses ? (
                        <Button
                          className="w-full sm:w-auto"
                          variant="secondary"
                          onClick={() => void handleAddRecurringExpense(recurringExpense)}
                          disabled={Boolean(pendingRecurringExpenseId)}
                        >
                          {isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CalendarClock className="h-4 w-4" />}
                          {t("expenses.recurringAddExpense")}
                        </Button>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </section>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardContent className="pt-5 sm:pt-6">
          {loadState === "loading" ? (
            <div className="rounded-md border border-dashed border-border-strong bg-surface-muted px-4 py-10 text-center text-sm font-medium text-muted-foreground">
              {t("expenses.loading")}
            </div>
          ) : null}

          {loadState === "error" ? (
            <Alert>{t("expenses.loadError")}</Alert>
          ) : null}

          {loadState === "ready" && expenses.length === 0 ? (
            <div className="rounded-md border border-dashed border-border-strong bg-surface-muted px-4 py-10 text-center">
              <p className="font-medium text-foreground">{t("expenses.emptyTitle")}</p>
              <p className="mt-1 text-sm text-muted-foreground">{t("expenses.emptyDescription")}</p>
            </div>
          ) : null}

          {loadState === "ready" && expenses.length > 0 ? (
            <div className="divide-y-2 divide-border">
              {expenseGroups.map((group) => (
                <section key={group.categoryId} aria-labelledby={`expense-category-${group.categoryId}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 py-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <Button
                        className="h-11 w-11 shrink-0 !px-0"
                        variant="subtle"
                        aria-labelledby={`expense-category-${group.categoryId}`}
                        aria-expanded={!collapsedCategoryIds.has(group.categoryId)}
                        aria-controls={`expense-category-items-${group.categoryId}`}
                        onClick={() => toggleCategoryGroup(group.categoryId)}
                      >
                        <ChevronDown
                          className={[
                            "h-4 w-4",
                            collapsedCategoryIds.has(group.categoryId) ? "-rotate-90" : "",
                          ].join(" ")}
                        />
                      </Button>
                      <span className="min-w-0 break-words text-base font-medium" id={`expense-category-${group.categoryId}`}>
                        {group.label}
                      </span>
                    </div>
                    <p className="font-number text-base font-semibold text-foreground">{formatMoney(group.subtotalCents)}</p>
                  </div>
                  {!collapsedCategoryIds.has(group.categoryId) ? (
                    <ul id={`expense-category-items-${group.categoryId}`} className="divide-y divide-border border-t border-border">
                      {group.expenses.map((expense) => (
                        <li key={expense.id} className="flex gap-4 py-3 pl-7">
                          <div className="flex min-w-0 flex-1 flex-col gap-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-xs text-muted-foreground">{formatExpenseDayLabel(expense.date, language)}</p>
                              {expense.isRecurringExpense ? (
                                <span className="inline-flex w-fit items-center rounded-md border border-border-strong bg-surface-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
                                  {t("expenses.recurringBadge")}
                                </span>
                              ) : null}
                            </div>
                            {expense.note ? (
                              <p className="break-words text-sm text-foreground">{expense.note}</p>
                            ) : null}
                          </div>
                          <div className="flex shrink-0 items-center justify-end gap-2">
                            <p className="font-number text-right text-sm font-medium text-foreground">{formatMoney(expense.amountCents)}</p>
                            <ButtonChild
                              className="h-9 w-9 min-w-9 shrink-0 !px-0"
                              variant="secondary"
                              child={
                                <Link
                                  aria-label={t("expenses.editExpenseLabel", {
                                    category: group.label,
                                    date: formatExpenseDayLabel(expense.date, language),
                                  })}
                                  to={`/expenses/${expense.id}/edit?fromMonth=${selectedMonth}`}
                                >
                                  <Pencil className="h-4 w-4 shrink-0" aria-hidden="true" />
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

      <section
        aria-labelledby="expenses-backup-reminder-title"
        className="rounded-lg bg-primary px-4 py-4 text-primary-foreground sm:px-5"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <h2 id="expenses-backup-reminder-title" className="text-base font-semibold tracking-normal">
              {t("expenses.backup.title")}
            </h2>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-primary-foreground/80">
              {t("expenses.backup.description")}
            </p>
            <p className="mt-2 text-xs font-medium text-primary-foreground/70">
              {lastBackupDownloadedAt
                ? t("expenses.backup.lastDownloaded", { date: formatBackupDate(lastBackupDownloadedAt) })
                : t("expenses.backup.noneDownloaded")}
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-2 border-t border-primary-foreground/15 pt-4 lg:items-end lg:border-t-0 lg:pt-0">
            <Button
              className="w-full min-w-44 sm:w-auto"
              disabled={isDownloadingBackup}
              variant="inverse"
              onClick={() => void handleDownloadBackup()}
            >
              {isDownloadingBackup ? (
                <LoaderCircle className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              {isDownloadingBackup ? t("expenses.backup.downloading") : t("expenses.backup.download")}
            </Button>
            {backupErrorKey ? <p className="text-sm font-medium text-primary-foreground" role="alert">{t(backupErrorKey)}</p> : null}
            {backupMessageKey ? <p className="text-sm font-medium text-primary-foreground/80" role="status">{t(backupMessageKey)}</p> : null}
          </div>
        </div>
      </section>
    </div>
  );
}
