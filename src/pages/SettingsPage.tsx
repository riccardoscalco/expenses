import { type KeyboardEvent as ReactKeyboardEvent, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, CalendarClock, ChevronDown, Download, FolderCog, Upload } from "lucide-react";
import { Link } from "react-router-dom";

import { Alert } from "../components/ui/Alert";
import { Button, ButtonChild } from "../components/ui/Button";
import { Card, CardContent, CardHeader } from "../components/ui/Card";
import { Input, Label, Select } from "../components/ui/Field";
import { useLanguage } from "../i18n/LanguageContext";
import type { SupportedLanguage } from "../i18n";
import { downloadBackupFile, readBackupFile } from "../lib/backup";
import {
  deleteMonthlyBudgetCents,
  getMonthlyBudgetCents,
  restoreBackupFile,
  saveMonthlyBudgetCents,
  type BackupFile,
} from "../lib/db";
import { parseAmountToCents } from "../lib/money";
import { applyStoredTheme, applyTheme, defaultTheme, getStoredTheme, setStoredTheme } from "../lib/theme";
import type { AppTheme } from "../types";

function formatBudgetInput(amountCents: number | undefined) {
  return amountCents ? (amountCents / 100).toFixed(2) : "";
}

export function SettingsPage() {
  const { t } = useTranslation();
  const { language, refreshLanguage, setLanguage } = useLanguage();
  const [theme, setTheme] = useState<AppTheme>(defaultTheme);
  const [saveError, setSaveError] = useState("");
  const [budgetInput, setBudgetInput] = useState("");
  const [budgetValidationError, setBudgetValidationError] = useState("");
  const [budgetSaveError, setBudgetSaveError] = useState("");
  const [backupMessageKey, setBackupMessageKey] = useState("");
  const [backupErrorKey, setBackupErrorKey] = useState("");
  const [isExporting, setIsExporting] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [selectedBackup, setSelectedBackup] = useState<BackupFile | null>(null);
  const pageContentRef = useRef<HTMLDivElement>(null);
  const restoreDialogRef = useRef<HTMLDivElement>(null);
  const cancelRestoreButtonRef = useRef<HTMLButtonElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isRestoringRef = useRef(isRestoring);
  const themeRequestRef = useRef(0);
  const budgetRequestRef = useRef(0);

  useEffect(() => {
    isRestoringRef.current = isRestoring;
  }, [isRestoring]);

  useEffect(() => {
    let isCurrent = true;
    const requestId = ++themeRequestRef.current;

    getStoredTheme()
      .then((storedTheme) => {
        if (!isCurrent || requestId !== themeRequestRef.current) {
          return;
        }

        setTheme(storedTheme);
      })
      .catch(() => {
        if (!isCurrent || requestId !== themeRequestRef.current) {
          return;
        }

        setTheme(defaultTheme);
      });

    return () => {
      isCurrent = false;
    };
  }, []);

  useEffect(() => {
    let isCurrent = true;
    const requestId = ++budgetRequestRef.current;

    getMonthlyBudgetCents()
      .then((amountCents) => {
        if (isCurrent && requestId === budgetRequestRef.current) {
          setBudgetInput(formatBudgetInput(amountCents));
        }
      })
      .catch(() => {
        if (isCurrent && requestId === budgetRequestRef.current) {
          setBudgetInput("");
        }
      });

    return () => {
      isCurrent = false;
    };
  }, []);

  useEffect(() => {
    const pageContent = pageContentRef.current;

    if (!selectedBackup || !pageContent) {
      return;
    }

    const previousActiveElement = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;

    pageContent.inert = true;
    cancelRestoreButtonRef.current?.focus();

    function handleDialogKeyDown(event: KeyboardEvent) {
      const dialog = restoreDialogRef.current;

      if (!dialog) {
        return;
      }

      if (event.key === "Escape" && !isRestoringRef.current) {
        event.preventDefault();
        setSelectedBackup(null);
        return;
      }

      if (event.key !== "Tab") {
        return;
      }

      const focusableElements = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          [
            "a[href]",
            "button:not([disabled])",
            "input:not([disabled])",
            "select:not([disabled])",
            "textarea:not([disabled])",
            '[tabindex]:not([tabindex="-1"])',
          ].join(",")
        )
      );

      if (focusableElements.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];

      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    }

    document.addEventListener("keydown", handleDialogKeyDown);

    return () => {
      pageContent.inert = false;
      document.removeEventListener("keydown", handleDialogKeyDown);
      previousActiveElement?.focus();
    };
  }, [selectedBackup]);

  async function handleLanguageChange(nextLanguage: SupportedLanguage) {
    setSaveError("");

    try {
      await setLanguage(nextLanguage);
    } catch {
      setSaveError(t("settings.language.saveError"));
    }
  }

  async function handleThemeChange(nextTheme: AppTheme) {
    const previousTheme = theme;
    const requestId = ++themeRequestRef.current;

    setSaveError("");
    setTheme(nextTheme);

    try {
      await setStoredTheme(nextTheme);
    } catch {
      if (requestId !== themeRequestRef.current) {
        return;
      }

      setTheme(previousTheme);
      applyTheme(previousTheme);
      setSaveError(t("settings.theme.saveError"));
    }
  }

  function handleBudgetChange(nextValue: string) {
    ++budgetRequestRef.current;
    setBudgetInput(nextValue);
    setBudgetValidationError("");
    setBudgetSaveError("");

    if (nextValue.trim() === "") {
      return;
    }

    const amountCents = parseAmountToCents(nextValue);

    if (!amountCents || amountCents <= 0) {
      setBudgetValidationError(t("settings.budget.errors.invalid"));
    }
  }

  async function handleBudgetCommit() {
    const requestId = ++budgetRequestRef.current;

    setBudgetSaveError("");

    if (budgetInput.trim() === "") {
      try {
        await deleteMonthlyBudgetCents();
      } catch {
        if (requestId === budgetRequestRef.current) {
          setBudgetSaveError(t("settings.budget.saveError"));
        }
      }

      return;
    }

    const amountCents = parseAmountToCents(budgetInput);

    if (!amountCents || amountCents <= 0) {
      setBudgetValidationError(t("settings.budget.errors.invalid"));
      return;
    }

    setBudgetValidationError("");

    try {
      await saveMonthlyBudgetCents(amountCents);
    } catch {
      if (requestId === budgetRequestRef.current) {
        setBudgetSaveError(t("settings.budget.saveError"));
      }
    }
  }

  function handleBudgetKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      void handleBudgetCommit();
    }
  }

  async function handleDownloadBackup() {
    setBackupMessageKey("");
    setBackupErrorKey("");
    setIsExporting(true);

    try {
      await downloadBackupFile();
      setBackupMessageKey("settings.backup.successExport");
    } catch {
      setBackupErrorKey("settings.backup.exportError");
    } finally {
      setIsExporting(false);
    }
  }

  function handleRestoreClick() {
    fileInputRef.current?.click();
  }

  async function handleBackupFileChange(file: File | undefined) {
    if (!file) {
      return;
    }

    setBackupMessageKey("");
    setBackupErrorKey("");
    setSelectedBackup(null);

    try {
      const backup = await readBackupFile(file);
      setSelectedBackup(backup);
    } catch {
      setBackupErrorKey("settings.backup.importError");
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  function handleCancelRestore() {
    setSelectedBackup(null);
  }

  async function handleConfirmRestore() {
    if (!selectedBackup) {
      return;
    }

    const budgetRequestId = ++budgetRequestRef.current;

    setBackupMessageKey("");
    setBackupErrorKey("");
    setIsRestoring(true);

    try {
      await restoreBackupFile(selectedBackup);
      await refreshLanguage();
      setTheme(await applyStoredTheme());
      const restoredBudgetCents = await getMonthlyBudgetCents();

      if (budgetRequestId === budgetRequestRef.current) {
        setBudgetInput(formatBudgetInput(restoredBudgetCents));
        setBudgetValidationError("");
        setBudgetSaveError("");
      }

      setSelectedBackup(null);
      setBackupMessageKey("settings.backup.successRestore");
    } catch {
      setSelectedBackup(null);
      setBackupErrorKey("settings.backup.importError");
    } finally {
      setIsRestoring(false);
    }
  }

  return (
    <>
      <div ref={pageContentRef} className="flex flex-1 flex-col gap-5">
        <header className="flex items-center justify-between gap-3">
          <ButtonChild
            className="px-3"
            variant="ghost"
            child={
              <Link aria-label={t("settings.backToExpenses")} to="/expenses">
                <ArrowLeft className="h-4 w-4" />
                <span>{t("common.expenses")}</span>
              </Link>
            }
          />
        </header>

      <div className="space-y-1">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{t("settings.title")}</p>
        <h1 className="text-xl font-semibold tracking-normal sm:text-2xl">{t("settings.manage")}</h1>
      </div>

      {saveError ? <Alert>{saveError}</Alert> : null}
      {budgetSaveError ? <Alert>{budgetSaveError}</Alert> : null}
      {backupErrorKey ? <Alert>{t(backupErrorKey)}</Alert> : null}
      {backupMessageKey ? <Alert variant="success">{t(backupMessageKey)}</Alert> : null}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold tracking-normal text-foreground">{t("recurringExpenses.title")}</h2>
            <p className="text-sm leading-6 text-muted-foreground">{t("settings.recurringExpenses.description")}</p>
          </CardHeader>
          <CardContent>
            <ButtonChild
              className="w-full justify-start sm:w-auto"
              variant="secondary"
              child={
                <Link to="/settings/recurring-expenses">
                  <CalendarClock className="h-4 w-4" />
                  {t("settings.recurringExpenses.action")}
                </Link>
              }
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold tracking-normal text-foreground">{t("categories.title")}</h2>
            <p className="text-sm leading-6 text-muted-foreground">{t("settings.categories.description")}</p>
          </CardHeader>
          <CardContent>
            <ButtonChild
              className="w-full justify-start sm:w-auto"
              variant="secondary"
              child={
                <Link to="/settings/categories">
                  <FolderCog className="h-4 w-4" />
                  {t("settings.categories.action")}
                </Link>
              }
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h3 className="text-base font-semibold tracking-normal text-foreground">{t("settings.backup.download")}</h3>
            <p className="text-sm leading-6 text-muted-foreground">{t("settings.backup.downloadDescription")}</p>
          </CardHeader>
          <CardContent>
            <Button
              className="w-full justify-start sm:w-auto"
              disabled={isExporting}
              variant="secondary"
              onClick={handleDownloadBackup}
            >
              <Download className="h-4 w-4" />
              {isExporting ? t("settings.backup.downloading") : t("settings.backup.download")}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h3 className="text-base font-semibold tracking-normal text-foreground">{t("settings.backup.restore")}</h3>
            <p className="text-sm leading-6 text-muted-foreground">{t("settings.backup.restoreDescription")}</p>
          </CardHeader>
          <CardContent>
            <Button
              className="w-full justify-start sm:w-auto"
              disabled={isRestoring}
              variant="secondary"
              onClick={handleRestoreClick}
            >
              <Upload className="h-4 w-4" />
              {isRestoring ? t("settings.backup.restoring") : t("settings.backup.restore")}
            </Button>
            <input
              ref={fileInputRef}
              className="sr-only"
              type="file"
              accept="application/gzip,application/json,.json.gz,.json"
              aria-label={t("settings.backup.fileLabel")}
              onChange={(event) => void handleBackupFileChange(event.target.files?.[0])}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold tracking-normal text-foreground">{t("settings.budget.title")}</h2>
            <p className="text-sm leading-6 text-muted-foreground">{t("settings.budget.description")}</p>
          </CardHeader>
          <CardContent>
            <div className="max-w-xs space-y-2">
              <Label htmlFor="monthly-budget">{t("settings.budget.label")}</Label>
              <Input
                aria-describedby={budgetValidationError ? "monthly-budget-error" : undefined}
                aria-invalid={budgetValidationError ? true : undefined}
                id="monthly-budget"
                inputMode="decimal"
                placeholder={t("settings.budget.placeholder")}
                value={budgetInput}
                onBlur={() => void handleBudgetCommit()}
                onChange={(event) => handleBudgetChange(event.target.value)}
                onKeyDown={handleBudgetKeyDown}
              />
              {budgetValidationError ? (
                <p id="monthly-budget-error" className="text-sm font-medium text-destructive">
                  {budgetValidationError}
                </p>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold tracking-normal text-foreground">{t("settings.language.title")}</h2>
            <p className="text-sm leading-6 text-muted-foreground">{t("settings.language.description")}</p>
          </CardHeader>
          <CardContent>
            <div className="max-w-xs space-y-2">
              <Label htmlFor="language">{t("settings.language.label")}</Label>
              <div className="relative">
                <Select
                  className="appearance-none pr-11"
                  id="language"
                  value={language}
                  onChange={(event) => handleLanguageChange(event.target.value as SupportedLanguage)}
                >
                  <option value="en">{t("settings.language.english")}</option>
                  <option value="it">{t("settings.language.italian")}</option>
                </Select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-foreground" aria-hidden="true" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold tracking-normal text-foreground">{t("settings.theme.title")}</h2>
            <p className="text-sm leading-6 text-muted-foreground">{t("settings.theme.description")}</p>
          </CardHeader>
          <CardContent>
            <div className="max-w-xs space-y-2">
              <Label htmlFor="theme">{t("settings.theme.label")}</Label>
              <div className="relative">
                <Select
                  className="appearance-none pr-11"
                  id="theme"
                  value={theme}
                  onChange={(event) => handleThemeChange(event.target.value as AppTheme)}
                >
                  <option value="neutral">{t("settings.theme.neutral")}</option>
                  <option value="blue">{t("settings.theme.blue")}</option>
                  <option value="gold">{t("settings.theme.gold")}</option>
                  <option value="purple">{t("settings.theme.purple")}</option>
                </Select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-foreground" aria-hidden="true" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      </div>

      {selectedBackup ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4"
          role="presentation"
        >
          <div
            aria-describedby="restore-backup-description"
            aria-labelledby="restore-backup-title"
            aria-modal="true"
            className="w-full max-w-md rounded-lg bg-surface p-5 shadow-lg"
            ref={restoreDialogRef}
            role="dialog"
            tabIndex={-1}
          >
            <h2 id="restore-backup-title" className="text-lg font-semibold tracking-normal text-foreground">
              {t("settings.backup.dialogTitle")}
            </h2>
            <p id="restore-backup-description" className="mt-3 text-sm leading-6 text-muted-foreground">
              {t("settings.backup.dialogBody")}
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                ref={cancelRestoreButtonRef}
                disabled={isRestoring}
                variant="secondary"
                onClick={handleCancelRestore}
              >
                {t("settings.backup.cancel")}
              </Button>
              <Button disabled={isRestoring} variant="danger" onClick={handleConfirmRestore}>
                {isRestoring ? t("settings.backup.restoring") : t("settings.backup.confirm")}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
