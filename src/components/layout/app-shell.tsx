import Link from "next/link";
import type { ReactNode } from "react";
import { OnboardingGate } from "@/components/auth/onboarding-gate";
import { BrandMark } from "@/components/brand-mark";
import { MobileNavigation } from "@/components/layout/mobile-navigation";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <OnboardingGate>
      <div className="mx-auto min-h-dvh max-w-screen-xl px-4 pb-28 pt-5 sm:px-8 sm:pb-10">
        <header className="mb-10 flex items-center justify-between">
          <Link className="flex items-center gap-3" href="/">
            <BrandMark />
            <span className="text-sm font-semibold tracking-tight">Ascendancy</span>
          </Link>
          <span className="rounded-full border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground">
            Today
          </span>
        </header>
        <main>{children}</main>
        <MobileNavigation />
      </div>
    </OnboardingGate>
  );
}
