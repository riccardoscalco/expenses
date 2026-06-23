import { cloneElement, forwardRef, isValidElement, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type ReactElement } from "react";

type ButtonVariant = "primary" | "secondary" | "subtle" | "ghost" | "inverse" | "danger";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
};

type ButtonLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  variant?: ButtonVariant;
};

const variants: Record<ButtonVariant, string> = {
  primary: "border border-primary bg-primary text-primary-foreground hover:bg-primary-hover",
  secondary: "border border-border bg-muted text-foreground hover:bg-muted-hover",
  subtle: "bg-muted-hover text-muted-foreground hover:bg-muted-active hover:text-foreground",
  ghost: "bg-muted-hover/70 text-foreground hover:bg-muted-hover",
  inverse: "bg-primary-foreground text-primary hover:bg-primary-foreground/90",
  danger: "border border-destructive bg-destructive text-destructive-foreground hover:bg-destructive-hover",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({
  className = "",
  variant = "primary",
  type = "button",
  ...props
}, ref) {
  return (
    <button
      ref={ref}
      type={type}
      className={[
        "inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-md px-4 text-sm font-semibold",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        "disabled:pointer-events-none disabled:opacity-55",
        variants[variant],
        className,
      ].join(" ")}
      {...props}
    />
  );
});

function buttonClassName(variant: ButtonVariant = "primary", className = "") {
  return [
    "inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-md px-4 text-sm font-semibold",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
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
