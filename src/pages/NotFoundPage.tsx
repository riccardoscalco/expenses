import { Link } from "react-router-dom";

import { ButtonChild } from "../components/ui/Button";
import { Card, CardContent, CardHeader } from "../components/ui/Card";
import { PixelPlus } from "../components/ui/PixelIcon";

export function NotFoundPage() {
  return (
    <div className="flex flex-1 items-center">
      <Card className="w-full">
        <CardHeader>
          <p className="text-sm font-medium text-muted-foreground">Family Expenses</p>
          <h1 className="text-2xl font-semibold tracking-normal">Page not found</h1>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            We couldn't find the page you're looking for.
          </p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <ButtonChild className="w-full sm:w-auto" child={<Link to="/expenses">Go to expenses</Link>} />
            <ButtonChild
              className="w-full sm:w-auto"
              variant="secondary"
              child={
                <Link to="/expenses/new">
                  <PixelPlus className="h-4 w-4" />
                  Add expense
                </Link>
              }
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
