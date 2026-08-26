import { AppShell } from "@/components/layout/app-shell";
import { SectionIntroduction } from "@/components/layout/section-introduction";
import { AccountPanel } from "@/components/profile/account-panel";
import { BrainProfilePanel } from "@/components/profile/brain-profile-panel";

export default function ProfilePage() {
  return (
    <AppShell>
      <SectionIntroduction eyebrow="Profile" title="Your journey, on your terms.">
        Your account and personal health records are protected by the private data
        foundation that now powers Ascendancy.
      </SectionIntroduction>
      <AccountPanel />
      <BrainProfilePanel />
    </AppShell>
  );
}
