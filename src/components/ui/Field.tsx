import type { InputHTMLAttributes, LabelHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

export function Label({ className = "", ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={["text-xs font-bold uppercase leading-none text-primary", className].join(" ")}
      {...props}
    />
  );
}

export function Input({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={[
        "h-11 w-full rounded-sm border-2 border-input bg-background/70 px-3 text-sm text-foreground outline-none transition",
        "placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring",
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
        "h-11 w-full rounded-sm border-2 border-input bg-background/70 px-3 text-sm text-foreground outline-none transition",
        "focus:border-ring focus:ring-2 focus:ring-ring",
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
        "min-h-24 w-full rounded-sm border-2 border-input bg-background/70 px-3 py-2 text-sm text-foreground outline-none transition",
        "placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring",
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

  return <p className="text-sm font-bold text-destructive">{message}</p>;
}
