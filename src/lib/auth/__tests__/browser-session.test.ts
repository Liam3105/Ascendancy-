// @vitest-environment jsdom

import { afterEach, describe, expect, it } from "vitest";
import {
  clearRememberedBrowserSession,
  getRememberedBrowserSession,
  rememberBrowserSession,
} from "@/lib/auth/browser-session";

const session = {
  access_token: "access-token",
  refresh_token: "refresh-token",
  expires_at: 1_800_000_000,
  expires_in: 3_600,
  token_type: "bearer",
  user: { id: "member-1" },
};

describe("browser session recovery", () => {
  afterEach(() => clearRememberedBrowserSession());

  it("remembers and restores a valid browser session", () => {
    rememberBrowserSession(session as never);

    expect(getRememberedBrowserSession()).toMatchObject({
      access_token: "access-token",
      refresh_token: "refresh-token",
    });
  });

  it("ignores invalid stored data", () => {
    window.localStorage.setItem("ascendancy.browser-session", "not-json");

    expect(getRememberedBrowserSession()).toBeNull();
  });
});
