import { cloneElement, isValidElement, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type ReactElement } from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
};

type ButtonLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  variant?: ButtonVariant;
};

const variants: Record<ButtonVariant, string> = {
  primary: "bg-primary text-primary-foreground hover:bg-primary/90",
  secondary: "border border-border bg-card text-foreground hover:bg-muted",
  ghost: "text-foreground hover:bg-muted",
  danger: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
};

export function Button({
  className = "",
  variant = "primary",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={[
        "inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-md px-4 text-sm font-medium transition",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        "disabled:pointer-events-none disabled:opacity-55",
        variants[variant],
        className,
      ].join(" ")}
      {...props}
    />
  );
}

export function buttonClassName(variant: ButtonVariant = "primary", className = "") {
  return [
    "inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-md px-4 text-sm font-medium transition",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
    "aria-disabled:pointer-events-none aria-disabled:opacity-55",
    variants[variant],
    className,
  ].join(" ");
}

export function ButtonLink({
  className = "",
  variant = "primary",
  children,
  ...props
}: ButtonLinkProps) {
  return (
    <a className={buttonClassName(variant, className)} {...props}>
      {children}
    </a>
  );
}

export function ButtonChild({
  child,
  className = "",
  variant = "primary",
}: {
  child: ReactElement<{ className?: string }>;
  className?: string;
  variant?: ButtonVariant;
}) {
  if (!isValidElement(child)) {
    return null;
  }

  return cloneElement(child, {
    className: buttonClassName(variant, [child.props.className ?? "", className].join(" ")),
  });
}
