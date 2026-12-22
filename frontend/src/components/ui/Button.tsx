"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import {
  getButtonClasses,
  type ButtonSize,
  type ButtonVariant,
} from "@/components/ui/button-styles";

export {
  getButtonClasses,
  type ButtonSize,
  type ButtonVariant,
} from "@/components/ui/button-styles";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={getButtonClasses({ variant, size, className })}
      {...props}
    >
      {children}
    </button>
  );
}
