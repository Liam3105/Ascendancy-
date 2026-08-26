export const PASSWORD_MIN_LENGTH = 8;

export const SUPABASE_CONFIGURATION_MESSAGE =
  "Account creation is not connected yet. Supabase configuration is required.";

export function mapAuthError(error: unknown, action: "sign-in" | "sign-up" | "reset") {
  const message = error instanceof Error ? error.message.toLowerCase() : "";

  if (message.includes("already registered") || message.includes("already exists")) {
    return "An account already exists with this email. Try signing in instead.";
  }
  if (message.includes("password") && message.includes("weak")) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (
    message.includes("network") ||
    message.includes("fetch") ||
    message.includes("failed to fetch")
  ) {
    return "We couldn't reach the account service. Check your connection and try again.";
  }
  if (message.includes("not configured") || message.includes("supabase")) {
    return SUPABASE_CONFIGURATION_MESSAGE;
  }

  if (action === "sign-in") return "Your email or password is not recognised.";
  if (action === "reset") {
    return "We couldn't update your password. Request a new reset link and try again.";
  }
  return "We couldn't create your account. Please try again.";
}

export function signupMayAlreadyExist(data: {
  session: unknown;
  user: { identities?: unknown[] | null } | null;
}) {
  return !data.session && data.user?.identities?.length === 0;
}
