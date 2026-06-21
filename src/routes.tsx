import { Navigate, type RouteObject } from "react-router-dom";

import { AppLayout } from "./AppLayout";
import { CategoriesSettingsPage } from "./pages/CategoriesSettingsPage";
import { EditExpensePage } from "./pages/EditExpensePage";
import { ExpensesListPage } from "./pages/ExpensesListPage";
import { NewExpensePage } from "./pages/NewExpensePage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { RecurringExpensesSettingsPage } from "./pages/RecurringExpensesSettingsPage";
import { SettingsPage } from "./pages/SettingsPage";

export const appRoutes: RouteObject[] = [
  {
    element: <AppLayout />,
    children: [
      { path: "/", element: <Navigate to="/expenses" replace /> },
      { path: "/expenses", element: <ExpensesListPage /> },
      { path: "/expenses/new", element: <NewExpensePage /> },
      { path: "/expenses/:expenseId/edit", element: <EditExpensePage /> },
      { path: "/settings", element: <SettingsPage /> },
      { path: "/settings/categories", element: <CategoriesSettingsPage /> },
      { path: "/settings/recurring-expenses", element: <RecurringExpensesSettingsPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
