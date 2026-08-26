// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const authMocks = vi.hoisted(() => ({
  isConfigured: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  signInWithPassword: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: authMocks.replace,
    refresh: authMocks.refresh,
  }),
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ auth: { signInWithPassword: authMocks.signInWithPassword } }),
  isSupabaseConfigured: authMocks.isConfigured,
}));

vi.mock("@/lib/auth/browser-session", () => ({
  rememberBrowserSession: vi.fn(),
}));

import { LoginForm } from "@/components/auth/login-form";

describe("LoginForm", () => {
  beforeEach(() => {
    authMocks.isConfigured.mockReturnValue(true);
    authMocks.replace.mockReset();
    authMocks.refresh.mockReset();
    authMocks.signInWithPassword.mockReset();
    window.history.replaceState({}, "", "/login?next=/workouts/coach");
  });

  afterEach(() => cleanup());

  it("keeps the authenticated client alive while routing to the requested page", async () => {
    authMocks.signInWithPassword.mockResolvedValue({
      data: { session: { access_token: "access-token" } },
      error: null,
    });
    const user = userEvent.setup();
    render(<LoginForm />);

    await user.type(screen.getByLabelText("Email"), "member@example.com");
    await user.type(screen.getByLabelText("Password"), "securepass");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() =>
      expect(authMocks.replace).toHaveBeenCalledWith("/workouts/coach"),
    );
    expect(authMocks.refresh).toHaveBeenCalledTimes(1);
  });
});
