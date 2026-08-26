import { AppShell } from "@/components/layout/app-shell";
import { SectionIntroduction } from "@/components/layout/section-introduction";
export default function NutritionPage() {
  return (
    <AppShell>
      <SectionIntroduction eyebrow="Nutrition" title="Nourish your momentum.">
        Nutrition workflows can be built here with the same accessible components,
        secure user context, and robust form infrastructure.
      </SectionIntroduction>
    </AppShell>
  );
}
