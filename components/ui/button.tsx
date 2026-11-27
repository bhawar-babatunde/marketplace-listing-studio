"use client";

import React, { forwardRef } from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "destructive" | "outline";
  size?: "xs" | "sm" | "md" | "lg" | "icon";
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", disabled, children, ...props }, ref) => {
    const baseStyles =
      "inline-flex items-center justify-center font-medium transition-all select-none focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/20 disabled:opacity-50 disabled:pointer-events-none active:scale-[0.98]";

    const variantStyles = {
      // Primary: solid accent
      primary:
        "bg-primary text-primary-foreground hover:bg-primary-hover shadow-xs border border-transparent font-semibold",
      // Secondary: soft neutral
      secondary:
        "bg-surface hover:bg-surface-hover text-foreground border border-border shadow-xs",
      // Ghost: tertiary
      ghost:
        "text-muted-foreground hover:text-foreground hover:bg-surface-hover border border-transparent",
      // Destructive
      destructive:
        "bg-destructive text-destructive-foreground hover:bg-destructive/90 shadow-xs border border-transparent",
      // Outline
      outline:
        "border border-border text-foreground hover:bg-surface-hover hover:border-border-hover",
    };

    const sizeStyles = {
      xs: "text-[11px] px-2.5 py-1 rounded-lg gap-1.5",
      sm: "text-xs px-3 py-1.5 rounded-xl gap-1.5",
      md: "text-xs font-semibold px-4 py-2 rounded-xl gap-2",
      lg: "text-sm font-semibold px-5 py-2.5 rounded-xl gap-2.5",
      icon: "w-8 h-8 p-0 rounded-xl",
    };

    return (
      <button
        ref={ref}
        disabled={disabled}
        className={cn(baseStyles, variantStyles[variant], sizeStyles[size], className)}
        {...props}
      >
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";
