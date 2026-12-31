import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "success" | "warning" | "danger" | "info" | "neutral";
}

export function Badge({
  className,
  variant = "neutral",
  ...props
}: BadgeProps) {
  const styles: Record<NonNullable<BadgeProps["variant"]>, string> = {
    success: "bg-zinc-900 text-white border-zinc-900",
    warning: "bg-zinc-100 text-zinc-800 border-zinc-300",
    danger: "bg-red-50 text-red-700 border-red-200",
    info: "bg-zinc-100 text-zinc-900 border-zinc-200",
    neutral: "bg-zinc-100 text-zinc-600 border-zinc-200",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        styles[variant],
        className
      )}
      {...props}
    />
  );
}
