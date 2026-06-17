import { ArrowLeft, Loader2, Save } from "lucide-react";
import { type FormEvent, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { Alert } from "../components/ui/Alert";
import { Button, ButtonChild } from "../components/ui/Button";
import { Card, CardContent, CardHeader } from "../components/ui/Card";
import { FieldError, Input, Label, Select, Textarea } from "../components/ui/Field";
import { predefinedCategories } from "../lib/categories";
import { createExpense } from "../lib/db";
import { isValidIsoDate, monthKeyFromIsoDate, todayIsoDate } from "../lib/date";
import { createId } from "../lib/id";
import { parseAmountToCents } from "../lib/money";

type FormErrors = Partial<Record<"amount" | "categoryId" | "date", string>>;

export function NewExpensePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const returnMonth = searchParams.get("fromMonth");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState(predefinedCategories[0]?.id ?? "");
  const [date, setDate] = useState(todayIsoDate());
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [saveError, setSaveError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const listHref = useMemo(() => {
    if (returnMonth && /^\d{4}-(0[1-9]|1[0-2])$/.test(returnMonth)) {
      return `/expenses?month=${returnMonth}`;
    }

    return "/expenses";
  }, [returnMonth]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaveError("");

    const nextErrors: FormErrors = {};
    const amountCents = parseAmountToCents(amount);

    if (!amount.trim()) {
      nextErrors.amount = "Enter an amount.";
    } else if (amountCents === null) {
      nextErrors.amount = "Enter a valid amount greater than zero.";
    }

    if (!categoryId) {
      nextErrors.categoryId = "Choose a category.";
    }

    if (!date) {
      nextErrors.date = "Choose a date.";
    } else if (!isValidIsoDate(date)) {
      nextErrors.date = "Choose a valid date.";
    }

    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0 || amountCents === null) {
      return;
    }

    setIsSaving(true);

    try {
      const timestamp = new Date().toISOString();

      await createExpense({
        id: createId(),
        amountCents,
        categoryId,
        date,
        note: note.trim(),
        createdAt: timestamp,
        updatedAt: timestamp,
      });

      navigate(`/expenses?month=${monthKeyFromIsoDate(date)}`);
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
          <form className="space-y-5" onSubmit={handleSubmit} noValidate>
            {saveError ? <Alert>{saveError}</Alert> : null}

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
                {predefinedCategories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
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

            <Button className="w-full sm:w-auto" type="submit" disabled={isSaving}>
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save expense
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
