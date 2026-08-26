// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const authMocks = vi.hoisted(() => ({
  isConfigured: vi.fn(),
  refresh: vi.fn(),
  replace: vi.fn(),
  signUp: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: authMocks.replace,
    refresh: authMocks.refresh,
  }),
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ auth: { signUp: authMocks.signUp } }),
  isSupabaseConfigured: authMocks.isConfigured,
}));

import { SignUpForm } from "@/components/auth/sign-up-form";

function renderForm() {
  return render(<SignUpForm />);
}

async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Email"), "member@example.com");
  await user.type(screen.getByLabelText("Create a password"), "securepass");
}

describe("SignUpForm", () => {
  beforeEach(() => {
    authMocks.isConfigured.mockReturnValue(true);
    authMocks.signUp.mockReset();
    authMocks.replace.mockReset();
    authMocks.refresh.mockReset();
  });

  afterEach(() => cleanup());

  it("submits valid credentials and shows the confirmation state", async () => {
    authMocks.signUp.mockResolvedValue({
      data: { session: null, user: { identities: [{ id: "identity-1" }] } },
      error: null,
    });
    const user = userEvent.setup();
    renderForm();

    await fillValidForm(user);
    await user.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => expect(authMocks.signUp).toHaveBeenCalledTimes(1));
    expect(authMocks.signUp).toHaveBeenCalledWith(
      expect.objectContaining({ email: "member@example.com", password: "securepass" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Check your email" }),
    ).toBeTruthy();
  });

  it("focuses validation feedback and does not submit an invalid email", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(screen.getByLabelText("Email"), "not-an-email");
    await user.type(screen.getByLabelText("Create a password"), "securepass");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Enter a valid email address.",
    );
    expect(authMocks.signUp).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Email")).toHaveFocus();
  });

  it("does not submit a password shorter than the enforced requirement", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(screen.getByLabelText("Email"), "member@example.com");
    await user.type(screen.getByLabelText("Create a password"), "short");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Use at least 8 characters.",
    );
    expect(authMocks.signUp).not.toHaveBeenCalled();
  });

  it("shows a clear unavailable state when Supabase is not configured", () => {
    authMocks.isConfigured.mockReturnValue(false);
    renderForm();

    expect(
      screen.getByText(
        "Account creation is not connected yet. Supabase configuration is required.",
      ),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Create account" })).toBeDisabled();
  });

  it("maps Supabase provider failures to useful feedback", async () => {
    authMocks.signUp.mockResolvedValue({
      data: { session: null, user: null },
      error: new Error("User already registered"),
    });
    const user = userEvent.setup();
    renderForm();

    await fillValidForm(user);
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "An account already exists with this email.",
    );
  });

  it("redirects an immediately authenticated user to onboarding", async () => {
    authMocks.signUp.mockResolvedValue({
      data: {
        session: { access_token: "token" },
        user: { identities: [{ id: "identity-1" }] },
      },
      error: null,
    });
    const user = userEvent.setup();
    renderForm();

    await fillValidForm(user);
    await user.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => expect(authMocks.replace).toHaveBeenCalledWith("/onboarding"));
  });

  it("reveals and re-hides the password without clearing it", async () => {
    const user = userEvent.setup();
    renderForm();
    const password = screen.getByLabelText("Create a password");

    await user.type(password, "securepass");
    expect(password).toHaveAttribute("type", "password");
    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(password).toHaveAttribute("type", "text");
    expect(password).toHaveValue("securepass");
    await user.click(screen.getByRole("button", { name: "Hide password" }));
    expect(password).toHaveAttribute("type", "password");
  });

  it("prevents duplicate sign-up requests while the first request is pending", async () => {
    let resolveRequest: (result: unknown) => void;
    authMocks.signUp.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRequest = resolve;
        }),
    );
    const user = userEvent.setup();
    renderForm();

    await fillValidForm(user);
    const button = screen.getByRole("button", { name: "Create account" });
    await user.click(button);
    await user.click(button);
    expect(authMocks.signUp).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Creating account…" })).toBeDisabled();

    resolveRequest!({
      data: { session: null, user: { identities: [{ id: "identity-1" }] } },
      error: null,
    });
    expect(
      await screen.findByRole("heading", { name: "Check your email" }),
    ).toBeTruthy();
  });
});
