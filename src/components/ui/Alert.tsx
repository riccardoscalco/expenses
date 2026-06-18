import type { HTMLAttributes } from "react";

type AlertVariant = "error" | "success";

const variants: Record<AlertVariant, string> = {
  error: "border-destructive bg-destructive/15 text-destructive shadow-[3px_3px_0_rgb(0_0_0_/_0.28)]",
  success: "border-primary bg-primary/15 text-primary shadow-[3px_3px_0_rgb(0_0_0_/_0.28)]",
};

type AlertProps = HTMLAttributes<HTMLDivElement> & {
  variant?: AlertVariant;
};

export function Alert({ className = "", variant = "error", ...props }: AlertProps) {
  return (
    <div
      className={[
        "rounded-sm border-2 px-4 py-3 text-sm font-bold",
        variants[variant],
        className,
      ].join(" ")}
      role="alert"
      {...props}
    />
  );
}
