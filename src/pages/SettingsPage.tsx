import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

import { Alert } from "../components/ui/Alert";
import { ButtonChild } from "../components/ui/Button";
import { Card, CardContent, CardHeader } from "../components/ui/Card";
import { Label, Select } from "../components/ui/Field";
import { PixelArrowLeft, PixelFolderCog } from "../components/ui/PixelIcon";
import { useLanguage } from "../i18n/LanguageProvider";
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
              <PixelArrowLeft className="h-4 w-4" />
              <span>{t("common.expenses")}</span>
            </Link>
          }
        />
      </header>

      <Card>
        <CardHeader>
          <p className="font-arcade text-[0.62rem] uppercase text-primary">{t("settings.title")}</p>
          <h1 className="text-2xl font-bold tracking-normal">{t("settings.manage")}</h1>
        </CardHeader>
        <CardContent className="space-y-6">
          {saveError ? <Alert>{saveError}</Alert> : null}

          <section className="space-y-2">
            <h2 className="font-arcade text-xs tracking-normal text-primary">{t("settings.language.title")}</h2>
            <div className="max-w-xs space-y-2">
              <Label htmlFor="language">{t("settings.language.label")}</Label>
              <Select
                id="language"
                value={language}
                onChange={(event) => handleLanguageChange(event.target.value as SupportedLanguage)}
              >
                <option value="en">{t("settings.language.english")}</option>
                <option value="it">{t("settings.language.italian")}</option>
              </Select>
            </div>
          </section>

          <ButtonChild
            className="w-full justify-start sm:w-auto"
            variant="secondary"
            child={
              <Link to="/settings/categories">
                <PixelFolderCog className="h-4 w-4" />
                {t("categories.title")}
              </Link>
            }
          />
        </CardContent>
      </Card>
    </div>
  );
}
