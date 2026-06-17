import { ArrowLeft, FolderCog } from "lucide-react";
import { Link } from "react-router-dom";

import { ButtonChild } from "../components/ui/Button";
import { Card, CardContent, CardHeader } from "../components/ui/Card";

export function SettingsPage() {
  return (
    <div className="flex flex-1 flex-col gap-5">
      <header className="flex items-center justify-between gap-3">
        <ButtonChild
          className="px-3"
          variant="ghost"
          child={
            <Link aria-label="Back to expenses" to="/expenses">
              <ArrowLeft className="h-4 w-4" />
              <span>Expenses</span>
            </Link>
          }
        />
      </header>

      <Card>
        <CardHeader>
          <p className="text-sm font-medium text-muted-foreground">Settings</p>
          <h1 className="text-2xl font-semibold tracking-normal">Manage app settings</h1>
        </CardHeader>
        <CardContent>
          <ButtonChild
            className="w-full justify-start sm:w-auto"
            variant="secondary"
            child={
              <Link to="/settings/categories">
                <FolderCog className="h-4 w-4" />
                Categories
              </Link>
            }
          />
        </CardContent>
      </Card>
    </div>
  );
}
