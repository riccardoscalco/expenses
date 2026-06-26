import { Outlet } from "react-router-dom";

export function AppLayout() {
  return (
    <main className="bg-dot-pattern min-h-screen text-foreground">
      <div className="mx-auto flex min-h-screen w-full max-w-3xl flex-col bg-background px-4 py-5 sm:px-6 sm:py-8">
        <Outlet />
      </div>
    </main>
  );
}
