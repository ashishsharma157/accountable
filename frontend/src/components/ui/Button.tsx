import { forwardRef, type ButtonHTMLAttributes } from "react";
import s from "./ui.module.css";

type Variant = "primary" | "secondary" | "ghost" | "info" | "danger";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: "md" | "sm";
  iconOnly?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", iconOnly, className, type = "button", ...rest },
  ref,
) {
  const cls = [s.btn, s[variant], size === "sm" && s.sm, iconOnly && s.icon, className]
    .filter(Boolean)
    .join(" ");
  return <button ref={ref} type={type} className={cls} {...rest} />;
});
