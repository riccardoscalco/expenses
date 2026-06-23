import type { HTMLAttributes } from "react";

type AlertVariant = "error" | "success";

const variants: Record<AlertVariant, string> = {
  error: "border-destructive-border bg-destructive-muted text-destructive",
  success: "border-border-strong bg-surface-muted text-foreground",
};

type AlertProps = HTMLAttributes<HTMLDivElement> & {
  variant?: AlertVariant;
};

export function Alert({ className = "", variant = "error", ...props }: AlertProps) {
  return (
    <div
      className={[
        "rounded-md border px-4 py-3 text-sm font-medium",
        variants[variant],
        className,
      ].join(" ")}
      role="alert"
      {...props}
    />
  );
}
