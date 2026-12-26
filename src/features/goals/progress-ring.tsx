"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export function ProgressRing({
  value,
  size = 54,
  strokeWidth = 4.5,
  complete = false,
  label,
}: {
  value: number;
  size?: number;
  strokeWidth?: number;
  complete?: boolean;
  label: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - clamped / 100);

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`${label}: ${clamped}%`}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-surface-muted"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className={cn(
            "transition-[stroke-dashoffset] duration-300 ease-out",
            complete ? "text-accent" : "text-foreground/80"
          )}
        />
      </svg>
      <span
        className={cn(
          "absolute inset-0 flex items-center justify-center text-[11px] font-semibold tabular-nums",
          complete ? "text-accent-foreground" : "text-foreground"
        )}
      >
        {complete ? <Check className="h-4 w-4 stroke-[2.5]" /> : `${clamped}%`}
      </span>
    </div>
  );
}
