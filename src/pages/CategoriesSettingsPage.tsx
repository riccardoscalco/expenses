import { type FormEvent, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Archive, ArrowLeft, Check, LoaderCircle, Pencil, Plus, RotateCcw, X } from "lucide-react";
import { Link } from "react-router-dom";

import { Alert } from "../components/ui/Alert";
import { Button, ButtonChild } from "../components/ui/Button";
import { Card, CardContent, CardHeader } from "../components/ui/Card";
import { FieldError, Input, Label } from "../components/ui/Field";
import { getCategoryDisplayLabel, hasDuplicateActiveCategoryLabel } from "../lib/categories";
import {
  createCategory,
  hideCategory,
  listCategories,
  restoreCategory,
  updateCategoryLabel,
} from "../lib/db";
import { createId } from "../lib/id";
import type { Category } from "../types";

type LoadState = "loading" | "ready" | "error";
type PendingAction = string | null;

export function CategoriesSettingsPage() {
  const { t } = useTranslation();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [addLabel, setAddLabel] = useState("");
  const [addError, setAddError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editingLabel, setEditingLabel] = useState("");
  const [editError, setEditError] = useState("");
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);

  const activeCategories = categories.filter((category) => !category.isHidden);
  const hiddenCategories = categories.filter((category) => category.isHidden);

  function loadCategoryRecords() {
    setLoadState("loading");

    return listCategories()
      .then((records) => {
        setCategories(records);
        setLoadState("ready");
      })
      .catch(() => {
        setCategories([]);
        setLoadState("error");
      });
  }

  useEffect(() => {
    void loadCategoryRecords();
  }, []);

  async function handleAddCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedLabel = addLabel.trim();
    setAddError("");
    setSaveError("");

    if (!trimmedLabel) {
      setAddError(t("categories.errors.required"));
      return;
    }

    if (hasDuplicateActiveCategoryLabel(trimmedLabel, categories)) {
      setAddError(t("categories.errors.duplicate"));
      return;
    }

    const hiddenMatch = hiddenCategories.find(
      (category) => category.label.trim().toLocaleLowerCase() === trimmedLabel.toLocaleLowerCase()
    );

    if (hiddenMatch) {
      setAddError(t("categories.errors.hiddenDuplicate"));
      return;
    }

    setIsAdding(true);

    try {
      const timestamp = new Date().toISOString();

      await createCategory({
        id: createId(),
        label: trimmedLabel,
        isHidden: false,
        isUserRenamed: true,
        createdAt: timestamp,
        updatedAt: timestamp,
      });
      setAddLabel("");
      await loadCategoryRecords();
    } catch {
      setSaveError(t("categories.errors.save"));
    } finally {
      setIsAdding(false);
    }
  }

  function startRename(category: Category) {
    setEditingCategoryId(category.id);
    setEditingLabel(category.label);
    setEditError("");
    setSaveError("");
  }

  async function saveRename(category: Category) {
    const trimmedLabel = editingLabel.trim();
    setEditError("");
    setSaveError("");

    if (!trimmedLabel) {
      setEditError(t("categories.errors.required"));
      return;
    }

    if (hasDuplicateActiveCategoryLabel(trimmedLabel, categories, category.id)) {
      setEditError(t("categories.errors.duplicate"));
      return;
    }

    setPendingAction(`rename:${category.id}`);

    try {
      await updateCategoryLabel(category.id, trimmedLabel);
      setEditingCategoryId(null);
      setEditingLabel("");
      await loadCategoryRecords();
    } catch {
      setSaveError(t("categories.errors.rename"));
    } finally {
      setPendingAction(null);
    }
  }

  async function handleHide(category: Category) {
    setSaveError("");

    if (activeCategories.length <= 1) {
      setSaveError(t("categories.errors.lastActive"));
      return;
    }

    setPendingAction(`hide:${category.id}`);

    try {
      await hideCategory(category.id);
      await loadCategoryRecords();
    } catch {
      setSaveError(t("categories.errors.archive"));
    } finally {
      setPendingAction(null);
    }
  }

  async function handleRestore(category: Category) {
    setSaveError("");

    if (hasDuplicateActiveCategoryLabel(category.label, categories, category.id)) {
      setSaveError(t("categories.errors.restoreDuplicate"));
      return;
    }

    setPendingAction(`restore:${category.id}`);

    try {
      await restoreCategory(category.id);
      await loadCategoryRecords();
    } catch {
      setSaveError(t("categories.errors.restore"));
    } finally {
      setPendingAction(null);
    }
  }

  function renderCategory(category: Category) {
    const isEditing = editingCategoryId === category.id;
    const isRenaming = pendingAction === `rename:${category.id}`;
    const isHiding = pendingAction === `hide:${category.id}`;
    const isRestoring = pendingAction === `restore:${category.id}`;
    const label = getCategoryDisplayLabel(category, t);

    return (
      <li key={category.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          {isEditing ? (
            <div className="space-y-2">
              <Label htmlFor={`category-${category.id}`}>{t("categories.name")}</Label>
              <Input
                id={`category-${category.id}`}
                value={editingLabel}
                onChange={(event) => setEditingLabel(event.target.value)}
                aria-invalid={Boolean(editError)}
              />
              <FieldError message={editError} />
            </div>
          ) : (
            <>
              <p className="break-words font-medium text-foreground">{label}</p>
            </>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {isEditing ? (
            <>
              <Button
                className="px-3"
                variant="secondary"
                onClick={() => {
                  setEditingCategoryId(null);
                  setEditingLabel("");
                  setEditError("");
                }}
                disabled={isRenaming}
              >
                <X className="h-4 w-4" />
                {t("common.cancel")}
              </Button>
              <Button className="px-3" onClick={() => saveRename(category)} disabled={isRenaming}>
                {isRenaming ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                {t("common.save")}
              </Button>
            </>
          ) : category.isHidden ? (
            <Button
              className="px-3"
              variant="secondary"
              onClick={() => handleRestore(category)}
              disabled={isRestoring}
            >
              {isRestoring ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
              {t("categories.restore")}
            </Button>
          ) : (
            <>
              <Button className="px-3" variant="secondary" onClick={() => startRename(category)}>
                <Pencil className="h-4 w-4" />
                {t("categories.rename")}
              </Button>
              <Button
                className="px-3"
                variant="secondary"
                onClick={() => handleHide(category)}
                disabled={isHiding}
              >
                {isHiding ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Archive className="h-4 w-4" />}
                {t("categories.archive")}
              </Button>
            </>
          )}
        </div>
      </li>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-5">
      <header className="flex items-center justify-between gap-3">
        <ButtonChild
          className="px-3"
          variant="ghost"
          child={
            <Link aria-label={t("settings.backToSettings")} to="/settings">
              <ArrowLeft className="h-4 w-4" />
              <span>{t("common.settings")}</span>
            </Link>
          }
        />
      </header>

      <Card>
        <CardHeader>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{t("settings.title")}</p>
          <h1 className="text-xl font-semibold tracking-normal sm:text-2xl">{t("categories.title")}</h1>
          <p className="text-sm leading-6 text-muted-foreground">{t("settings.categories.description")}</p>
        </CardHeader>
        <CardContent>
          {loadState === "loading" ? (
            <div className="rounded-md border border-dashed border-border-strong bg-surface-muted px-4 py-10 text-center text-sm font-medium text-muted-foreground">
              {t("categories.loading")}
            </div>
          ) : null}

          {loadState === "error" ? (
            <Alert>{t("categories.errors.load")}</Alert>
          ) : null}

          {loadState === "ready" ? (
            <div className="space-y-8">
              {saveError ? <Alert>{saveError}</Alert> : null}

              <form className="space-y-2" onSubmit={handleAddCategory} noValidate>
                <Label htmlFor="new-category">{t("categories.add")}</Label>
                <div className="space-y-3 md:flex md:items-start md:gap-3 md:space-y-0">
                  <div className="space-y-2 md:flex-1">
                    <Input
                      id="new-category"
                      value={addLabel}
                      onChange={(event) => setAddLabel(event.target.value)}
                      placeholder={t("categories.placeholder")}
                      aria-invalid={Boolean(addError)}
                    />
                    <FieldError message={addError} />
                  </div>
                  <Button type="submit" disabled={isAdding}>
                    {isAdding ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                    {t("categories.add")}
                  </Button>
                </div>
              </form>

              <section>
                <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{t("categories.active")}</h2>
                <ul className="mt-3 divide-y divide-border">
                  {activeCategories.map(renderCategory)}
                </ul>
              </section>

              <section>
                <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{t("categories.archived")}</h2>
                {hiddenCategories.length > 0 ? (
                  <ul className="mt-3 divide-y divide-border">
                    {hiddenCategories.map(renderCategory)}
                  </ul>
                ) : (
                  <p className="mt-3 rounded-md border border-dashed border-border-strong bg-surface-muted px-4 py-6 text-center text-sm font-medium text-muted-foreground">
                    {t("categories.emptyArchived")}
                  </p>
                )}
              </section>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
