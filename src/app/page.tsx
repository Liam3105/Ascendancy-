import { AppShell } from "@/components/layout/app-shell";
import { HomeDashboard } from "@/components/dashboard/home-dashboard";

export const dynamic = "force-dynamic";

export default function HomePage() {
  return (
    <AppShell>
      <HomeDashboard referenceDate={new Date().toISOString()} />
    </AppShell>
  );
}
