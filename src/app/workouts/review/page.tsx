import { AppShell } from "@/components/layout/app-shell";
import { BlockReview } from "@/components/training/block-review";

export const dynamic = "force-dynamic";

export default function BlockReviewPage() {
  return (
    <AppShell>
      <BlockReview referenceDate={new Date().toISOString()} />
    </AppShell>
  );
}
