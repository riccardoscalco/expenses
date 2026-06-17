import type { HTMLAttributes } from "react";

export function Alert({ className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={[
        "rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive",
        className,
      ].join(" ")}
      role="alert"
      {...props}
    />
  );
}
