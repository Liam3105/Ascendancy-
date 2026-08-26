"use client";

import { Eye, EyeOff } from "lucide-react";
import { forwardRef, type ComponentPropsWithoutRef, useState } from "react";
import { cn } from "@/lib/utils";

type PasswordInputProps = Omit<ComponentPropsWithoutRef<"input">, "type">;

export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  function PasswordInput({ className, ...props }, ref) {
    const [isVisible, setIsVisible] = useState(false);
    return (
      <div className="relative">
        <input
          {...props}
          className={cn(
            "h-12 w-full rounded-xl border border-border bg-background px-4 pr-12 text-sm outline-none transition focus:border-white/40 focus:ring-2 focus:ring-white/10",
            className,
          )}
          ref={ref}
          type={isVisible ? "text" : "password"}
        />
        <button
          aria-label={isVisible ? "Hide password" : "Show password"}
          className="absolute inset-y-0 right-0 grid min-h-12 min-w-12 place-items-center rounded-r-xl text-muted-foreground transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          onClick={() => setIsVisible((visible) => !visible)}
          type="button"
        >
          {isVisible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
    );
  },
);
