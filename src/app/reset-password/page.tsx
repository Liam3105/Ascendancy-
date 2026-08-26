import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata = { title: "Choose a new password" };

export default function ResetPasswordPage() {
  return (
    <AuthShell
      title="Choose a new password."
      description="Use a strong password you don’t use elsewhere."
    >
      <ResetPasswordForm />
    </AuthShell>
  );
}
