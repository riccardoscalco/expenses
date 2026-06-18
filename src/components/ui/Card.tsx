import type { HTMLAttributes } from "react";

export function Card({ className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <section
      className={[
        "scanline rounded-sm border-2 border-border bg-card text-card-foreground shadow-app",
        className,
      ].join(" ")}
      {...props}
    />
  );
}

export function CardHeader({ className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={["relative z-10 space-y-1.5 p-5 sm:p-6", className].join(" ")} {...props} />;
}

export function CardContent({ className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={["relative z-10 p-5 pt-0 sm:p-6 sm:pt-0", className].join(" ")} {...props} />;
}
