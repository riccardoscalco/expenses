import React from "react";
import ReactDOM from "react-dom/client";
import { Navigate, RouterProvider, createBrowserRouter } from "react-router-dom";

import { AppLayout } from "./AppLayout";
import { ExpensesListPage } from "./pages/ExpensesListPage";
import { NewExpensePage } from "./pages/NewExpensePage";
import "./styles.css";

const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: "/", element: <Navigate to="/expenses" replace /> },
      { path: "/expenses", element: <ExpensesListPage /> },
      { path: "/expenses/new", element: <NewExpensePage /> },
    ],
  },
]);

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
);

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/service-worker.js").catch(() => {
      // The app remains usable without PWA registration.
    });
  });
}
