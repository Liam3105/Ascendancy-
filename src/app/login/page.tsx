import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <AuthShell title="Welcome back." description="Sign in to keep building momentum.">
      <LoginForm />
      <p className="mt-6 text-center text-sm text-muted-foreground">
        New to Ascendancy?{" "}
        <Link
          className="text-foreground underline-offset-4 hover:underline"
          href="/sign-up"
        >
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}
