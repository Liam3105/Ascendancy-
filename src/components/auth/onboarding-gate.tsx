"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-user-data";

export function OnboardingGate({ children }: { children: React.ReactNode }) {
  const { user, isConfigured, isLoading: isAuthLoading } = useAuth();

  if (!isConfigured || isAuthLoading || !user) return children;

  return (
    <AuthenticatedOnboardingGate userId={user.id}>
      {children}
    </AuthenticatedOnboardingGate>
  );
}

function AuthenticatedOnboardingGate({
  children,
  userId,
}: {
  children: React.ReactNode;
  userId: string;
}) {
  const router = useRouter();
  const { data: profile, isLoading } = useProfile(userId);
  const needsOnboarding = !isLoading && !profile?.onboarding_completed;

  useEffect(() => {
    if (needsOnboarding) router.replace("/onboarding");
  }, [needsOnboarding, router]);

  if (isLoading || needsOnboarding) {
    return (
      <main className="grid min-h-[50vh] place-items-center" aria-live="polite">
        <LoaderCircle className="size-5 animate-spin text-muted-foreground" />
        <span className="sr-only">Preparing your setup</span>
      </main>
    );
  }

  return children;
}
