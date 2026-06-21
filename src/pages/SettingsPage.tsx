import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, CalendarClock, ChevronDown, Download, FolderCog, Upload } from "lucide-react";
import { Link } from "react-router-dom";

import { Alert } from "../components/ui/Alert";
import { Button, ButtonChild } from "../components/ui/Button";
import { Card, CardContent, CardHeader } from "../components/ui/Card";
import { Label, Select } from "../components/ui/Field";
import { useLanguage } from "../i18n/LanguageContext";
import type { SupportedLanguage } from "../i18n";
import { createBackupFile, restoreBackupFile, validateBackupFile, type BackupFile } from "../lib/db";

function localBackupDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function SettingsPage() {
  const { t } = useTranslation();
  const { language, refreshLanguage, setLanguage } = useLanguage();
  const [saveError, setSaveError] = useState("");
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

  useEffect(() => {
    isRestoringRef.current = isRestoring;
  }, [isRestoring]);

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

  async function handleDownloadBackup() {
    setBackupMessageKey("");
    setBackupErrorKey("");
    setIsExporting(true);

    try {
      const backup = await createBackupFile();
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = `family-expenses-backup-${localBackupDate()}.json`;
      link.style.display = "none";
      document.body.append(link);
      link.click();
      window.setTimeout(() => {
        link.remove();
        URL.revokeObjectURL(url);
      }, 0);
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
      const backup = validateBackupFile(JSON.parse(await file.text()));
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

    setBackupMessageKey("");
    setBackupErrorKey("");
    setIsRestoring(true);

    try {
      await restoreBackupFile(selectedBackup);
      await refreshLanguage();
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
        <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">{t("settings.title")}</p>
        <h1 className="text-xl font-semibold tracking-normal sm:text-2xl">{t("settings.manage")}</h1>
      </div>

      {saveError ? <Alert>{saveError}</Alert> : null}
      {backupErrorKey ? <Alert>{t(backupErrorKey)}</Alert> : null}
      {backupMessageKey ? <Alert variant="success">{t(backupMessageKey)}</Alert> : null}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold tracking-normal text-zinc-950">{t("recurringExpenses.title")}</h2>
            <p className="text-sm leading-6 text-zinc-500">{t("settings.recurringExpenses.description")}</p>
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
            <h2 className="text-base font-semibold tracking-normal text-zinc-950">{t("categories.title")}</h2>
            <p className="text-sm leading-6 text-zinc-500">{t("settings.categories.description")}</p>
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
            <h3 className="text-base font-semibold tracking-normal text-zinc-950">{t("settings.backup.download")}</h3>
            <p className="text-sm leading-6 text-zinc-500">{t("settings.backup.downloadDescription")}</p>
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
            <h3 className="text-base font-semibold tracking-normal text-zinc-950">{t("settings.backup.restore")}</h3>
            <p className="text-sm leading-6 text-zinc-500">{t("settings.backup.restoreDescription")}</p>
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
              accept="application/json,.json"
              aria-label={t("settings.backup.fileLabel")}
              onChange={(event) => void handleBackupFileChange(event.target.files?.[0])}
            />
          </CardContent>
        </Card>

                <Card>
          <CardHeader>
            <h2 className="text-base font-semibold tracking-normal text-zinc-950">{t("settings.language.title")}</h2>
            <p className="text-sm leading-6 text-zinc-500">{t("settings.language.description")}</p>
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
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-950" aria-hidden="true" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      </div>

      {selectedBackup ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4"
          role="presentation"
        >
          <div
            aria-describedby="restore-backup-description"
            aria-labelledby="restore-backup-title"
            aria-modal="true"
            className="w-full max-w-md rounded-lg bg-white p-5 shadow-lg"
            ref={restoreDialogRef}
            role="dialog"
            tabIndex={-1}
          >
            <h2 id="restore-backup-title" className="text-lg font-semibold tracking-normal text-zinc-950">
              {t("settings.backup.dialogTitle")}
            </h2>
            <p id="restore-backup-description" className="mt-3 text-sm leading-6 text-zinc-600">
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
