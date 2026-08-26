"use client";

import { Apple, ChartNoAxesCombined, Dumbbell, House, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const items = [
  { href: "/", label: "Home", icon: House },
  { href: "/progress", label: "Progress", icon: ChartNoAxesCombined },
  { href: "/workouts", label: "Workouts", icon: Dumbbell },
  { href: "/nutrition", label: "Nutrition", icon: Apple },
  { href: "/profile", label: "Profile", icon: UserRound },
] as const;

export function MobileNavigation() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed inset-x-3 bottom-3 z-20 mx-auto flex max-w-md items-center justify-around rounded-2xl border border-white/10 bg-[#17181d]/90 p-2 shadow-2xl shadow-black/40 backdrop-blur-xl sm:sticky sm:bottom-4 sm:mx-0 sm:mt-10 sm:max-w-none"
    >
      <div className="flex w-full justify-around">
        {items.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              className={cn(
                "flex min-w-14 flex-col items-center gap-1 rounded-xl px-3 py-2 text-[10px] font-medium transition-colors",
                active
                  ? "bg-white text-black"
                  : "text-muted-foreground hover:text-foreground",
              )}
              href={href}
              key={href}
              aria-current={active ? "page" : undefined}
            >
              <Icon className="size-[18px]" strokeWidth={active ? 2.4 : 1.8} />
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
