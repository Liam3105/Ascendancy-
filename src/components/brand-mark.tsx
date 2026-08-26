import { cn } from "@/lib/utils";
export function BrandMark({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "grid size-9 place-items-center rounded-xl bg-white text-sm font-black text-black",
        className,
      )}
    >
      A
    </div>
  );
}
