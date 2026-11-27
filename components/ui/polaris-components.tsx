"use client";

/**
 * Polaris Components Adapter for Listing Studio
 *
 * Provides Shopify Polaris-inspired components for Seller Green theme (forms, buttons, badges, tables)
 * and unified theme-tokenized components for Light (Apple-inspired) and Night (Linear-inspired).
 *
 * Package: @shopify/polaris (MIT License / Shopify Software License)
 * Icons: lucide-react (ISC License)
 */

import React from "react";
import { useTheme } from "@/components/layout/theme-provider";
import { Button as TokenButton, ButtonProps } from "./button";
import { Badge as TokenBadge, BadgeProps } from "./badge";
import { Input as TokenInput, InputProps } from "./input";
import {
  Table as TokenTable,
  TableHeader as TokenTableHeader,
  TableBody as TokenTableBody,
  TableRow as TokenTableRow,
  TableHead as TokenTableHead,
  TableCell as TokenTableCell,
} from "./table";
import { cn } from "@/lib/utils";

// Theme-aware Polaris / Token Button
export function PolarisAdaptiveButton({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: ButtonProps) {
  const { theme } = useTheme();
  const isSellerGreen = theme === "seller-green";

  return (
    <TokenButton
      variant={variant}
      size={size}
      className={cn(
        isSellerGreen && [
          "font-sans tracking-tight",
          variant === "primary" && "bg-primary hover:bg-primary-hover shadow-xs border border-primary/30 rounded-lg",
          variant === "secondary" && "bg-surface hover:bg-surface-hover border-border rounded-lg text-foreground",
        ],
        className
      )}
      {...props}
    >
      {children}
    </TokenButton>
  );
}

// Theme-aware Polaris / Token Badge
export function PolarisAdaptiveBadge({
  variant = "default",
  size = "md",
  className,
  children,
  ...props
}: BadgeProps) {
  const { theme } = useTheme();
  const isSellerGreen = theme === "seller-green";

  return (
    <TokenBadge
      variant={variant}
      size={size}
      className={cn(
        isSellerGreen && [
          "font-medium rounded-md px-2 py-0.5 text-[11px]",
          variant === "success" && "bg-success-light text-success border border-success/30",
          variant === "warning" && "bg-warning-light text-warning border border-warning/30",
          variant === "destructive" && "bg-destructive-light text-destructive border border-destructive/30",
          variant === "default" && "bg-primary-light text-primary border border-primary/30",
        ],
        className
      )}
      {...props}
    >
      {children}
    </TokenBadge>
  );
}

// Theme-aware Polaris / Token TextField
export function PolarisAdaptiveTextField({
  label,
  error,
  helpText,
  className,
  ...props
}: InputProps & { label?: string; error?: string; helpText?: string }) {
  const { theme } = useTheme();
  const isSellerGreen = theme === "seller-green";

  return (
    <div className="space-y-1.5 w-full">
      {label && (
        <label className="text-xs font-semibold text-foreground flex items-center justify-between">
          <span>{label}</span>
          {isSellerGreen && <span className="text-[10px] text-muted-foreground font-normal">Polaris Form</span>}
        </label>
      )}
      <TokenInput
        className={cn(
          isSellerGreen && "rounded-lg border-border focus:border-primary focus:ring-1 focus:ring-primary/40",
          error && "border-destructive focus:border-destructive focus:ring-destructive/20",
          className
        )}
        {...props}
      />
      {error && <p className="text-[11px] text-destructive font-medium">{error}</p>}
      {helpText && !error && <p className="text-[11px] text-muted-foreground">{helpText}</p>}
    </div>
  );
}

// Export native tokenized components as standard primitives
export {
  TokenButton as Button,
  TokenBadge as Badge,
  TokenInput as Input,
  TokenTable as Table,
  TokenTableHeader as TableHeader,
  TokenTableBody as TableBody,
  TokenTableRow as TableRow,
  TokenTableHead as TableHead,
  TokenTableCell as TableCell,
};
