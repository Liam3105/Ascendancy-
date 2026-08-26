import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export function TrainingEmptyState() {
  return (
    <section className="rounded-3xl border border-border bg-card p-6 text-center sm:p-8">
      <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-white/[0.06] text-foreground">
        <MessageCircle className="size-5" />
      </span>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">
        Build a programme with intent
      </h1>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
        Tell Ascendancy Coach how you train, what matters most, and what needs to fit
        around real life.
      </p>
      <Button asChild className="mt-5 h-11">
        <Link href="/workouts/coach">Talk to Coach</Link>
      </Button>
    </section>
  );
}
