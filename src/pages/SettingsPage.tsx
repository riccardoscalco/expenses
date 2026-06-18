import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ChevronDown, FolderCog } from "lucide-react";
import { Link } from "react-router-dom";

import { Alert } from "../components/ui/Alert";
import { ButtonChild } from "../components/ui/Button";
import { Card, CardContent, CardHeader } from "../components/ui/Card";
import { Label, Select } from "../components/ui/Field";
import { useLanguage } from "../i18n/LanguageContext";
import type { SupportedLanguage } from "../i18n";

export function SettingsPage() {
  const { t } = useTranslation();
  const { language, setLanguage } = useLanguage();
  const [saveError, setSaveError] = useState("");

  async function handleLanguageChange(nextLanguage: SupportedLanguage) {
    setSaveError("");

    try {
      await setLanguage(nextLanguage);
    } catch {
      setSaveError(t("settings.language.saveError"));
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-5">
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

      <div className="grid gap-4 md:grid-cols-2">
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
      </div>
    </div>
  );
}
