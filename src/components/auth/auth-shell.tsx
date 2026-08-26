import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/brand-mark";

interface AuthShellProps {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthShell({ title, description, children, footer }: AuthShellProps) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md place-items-center px-5 py-8">
      <section className="w-full rounded-2xl border border-border bg-card p-6 shadow-2xl shadow-black/20 sm:p-8">
        <Link aria-label="Ascendancy home" className="inline-flex" href="/">
          <BrandMark />
        </Link>
        <h1 className="mt-8 text-3xl font-semibold tracking-[-0.04em]">{title}</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">{description}</p>
        {children}
        {footer && (
          <div className="mt-6 text-center text-sm text-muted-foreground">{footer}</div>
        )}
      </section>
    </main>
  );
}
