"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface ProgressRingProps {
  value: number;
  size?: number;
  strokeWidth?: number;
  children?: React.ReactNode;
  className?: string;
  trackClassName?: string;
  indicatorClassName?: string;
}

export function ProgressRing({
  value,
  size = 112,
  strokeWidth = 9,
  children,
  className,
  trackClassName,
  indicatorClassName,
}: ProgressRingProps) {
  const clampedValue = Math.max(0, Math.min(100, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clampedValue / 100) * circumference;

  return (
    <div
      className={cn("relative shrink-0", className)}
      style={{ height: size, width: size }}
    >
      <svg
        aria-label={`${Math.round(clampedValue)}% complete`}
        className="size-full -rotate-90"
        role="img"
        viewBox={`0 0 ${size} ${size}`}
      >
        <circle
          className={cn("stroke-white/[0.08]", trackClassName)}
          cx={size / 2}
          cy={size / 2}
          fill="none"
          r={radius}
          strokeWidth={strokeWidth}
        />
        <motion.circle
          className={cn("stroke-emerald-400", indicatorClassName)}
          cx={size / 2}
          cy={size / 2}
          fill="none"
          initial={{ strokeDashoffset: circumference }}
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          strokeWidth={strokeWidth}
          transition={{ duration: 0.8, ease: "easeOut" }}
        />
      </svg>
      {children ? (
        <div className="absolute inset-0 grid place-items-center text-center">
          {children}
        </div>
      ) : null}
    </div>
  );
}
