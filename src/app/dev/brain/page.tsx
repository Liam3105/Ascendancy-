import { notFound } from "next/navigation";
import { BrainInspector } from "@/components/brain/brain-inspector";
import { AppShell } from "@/components/layout/app-shell";
import { SectionIntroduction } from "@/components/layout/section-introduction";

export default function BrainInspectorPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <AppShell>
      <SectionIntroduction eyebrow="Development" title="Ascendancy Brain inspector">
        Inspect the structured context, recommendations, and insights generated for the
        signed-in member.
      </SectionIntroduction>
      <div className="mt-8">
        <BrainInspector />
      </div>
    </AppShell>
  );
}
