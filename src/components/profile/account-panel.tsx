"use client";

import { LoaderCircle, LogOut } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";

export function AccountPanel() {
  const router = useRouter();
  const { user, isConfigured, isLoading, signOut } = useAuth();
  async function handleSignOut() {
    await signOut();
    router.replace("/login");
    router.refresh();
  }
  if (isLoading)
    return (
      <div className="mt-10 grid min-h-24 place-items-center rounded-2xl border border-border bg-card">
        <LoaderCircle className="size-4 animate-spin text-muted-foreground" />
      </div>
    );
  if (!isConfigured)
    return (
      <section className="mt-10 rounded-2xl border border-border bg-card p-6">
        <p className="text-sm font-medium">Authentication is ready to connect.</p>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Add your Supabase environment variables to enable private accounts.
        </p>
      </section>
    );
  if (!user)
    return (
      <section className="mt-10 rounded-2xl border border-border bg-card p-6">
        <p className="text-sm font-medium">Your account</p>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Sign in to access the private data foundation behind Ascendancy.
        </p>
        <Button asChild className="mt-5">
          <Link href="/login">Sign in</Link>
        </Button>
      </section>
    );
  return (
    <section className="mt-10 rounded-2xl border border-border bg-card p-6">
      <p className="text-sm font-medium">Signed in</p>
      <p className="mt-2 text-sm text-muted-foreground">{user.email}</p>
      <Button className="mt-5" onClick={handleSignOut} variant="ghost">
        <LogOut className="mr-2 size-4" />
        Sign out
      </Button>
    </section>
  );
}
