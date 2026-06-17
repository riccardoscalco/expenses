import type { InputHTMLAttributes, LabelHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

export function Label({ className = "", ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={["text-sm font-medium leading-none text-foreground", className].join(" ")}
      {...props}
    />
  );
}

export function Input({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={[
        "h-11 w-full rounded-md border border-input bg-card px-3 text-sm outline-none transition",
        "placeholder:text-muted-foreground focus:ring-2 focus:ring-ring",
        className,
      ].join(" ")}
      {...props}
    />
  );
}

export function Select({ className = "", ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={[
        "h-11 w-full rounded-md border border-input bg-card px-3 text-sm outline-none transition",
        "focus:ring-2 focus:ring-ring",
        className,
      ].join(" ")}
      {...props}
    />
  );
}

export function Textarea({ className = "", ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={[
        "min-h-24 w-full rounded-md border border-input bg-card px-3 py-2 text-sm outline-none transition",
        "placeholder:text-muted-foreground focus:ring-2 focus:ring-ring",
        className,
      ].join(" ")}
      {...props}
    />
  );
}

export function FieldError({ message }: { message?: string }) {
  if (!message) {
    return null;
  }

  return <p className="text-sm font-medium text-destructive">{message}</p>;
}
