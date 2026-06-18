import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

import { ButtonChild } from "../components/ui/Button";
import { Card, CardContent, CardHeader } from "../components/ui/Card";
import { PixelPlus } from "../components/ui/PixelIcon";

export function NotFoundPage() {
  const { t } = useTranslation();

  return (
    <div className="flex flex-1 items-center">
      <Card className="w-full">
        <CardHeader>
          <p className="text-sm font-medium text-muted-foreground">{t("app.name")}</p>
          <h1 className="text-2xl font-semibold tracking-normal">{t("notFound.title")}</h1>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            {t("notFound.description")}
          </p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <ButtonChild className="w-full sm:w-auto" child={<Link to="/expenses">{t("notFound.goToExpenses")}</Link>} />
            <ButtonChild
              className="w-full sm:w-auto"
              variant="secondary"
              child={
                <Link to="/expenses/new">
                  <PixelPlus className="h-4 w-4" />
                  {t("expenses.addExpense")}
                </Link>
              }
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
