"use client";

import type { Session, User } from "@supabase/supabase-js";
import { useCallback, useEffect, useState } from "react";
import {
  clearRememberedBrowserSession,
  getRememberedBrowserSession,
  rememberBrowserSession,
} from "@/lib/auth/browser-session";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const isConfigured = isSupabaseConfigured();

  useEffect(() => {
    if (!isConfigured) {
      setIsLoading(false);
      return;
    }

    const supabase = createClient();
    void (async () => {
      const {
        data: { session: currentSession },
      } = await supabase.auth.getSession();
      if (currentSession) {
        rememberBrowserSession(currentSession);
        setSession(currentSession);
        setIsLoading(false);
        return;
      }

      const rememberedSession = getRememberedBrowserSession();
      if (!rememberedSession) {
        setSession(null);
        setIsLoading(false);
        return;
      }

      const { data, error } = await supabase.auth.setSession({
        access_token: rememberedSession.access_token,
        refresh_token: rememberedSession.refresh_token,
      });
      if (error || !data.session) {
        clearRememberedBrowserSession();
        setSession(null);
      } else {
        rememberBrowserSession(data.session);
        setSession(data.session);
      }
      setIsLoading(false);
    })();
    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      if (nextSession) rememberBrowserSession(nextSession);
      if (event === "SIGNED_OUT") clearRememberedBrowserSession();
      setIsLoading(false);
    });

    return () => listener.subscription.unsubscribe();
  }, [isConfigured]);

  const signOut = useCallback(async () => {
    if (!isConfigured) return;
    const { error } = await createClient().auth.signOut();
    if (error) throw error;
    clearRememberedBrowserSession();
  }, [isConfigured]);

  return {
    user: session?.user ?? (null as User | null),
    session,
    isLoading,
    isConfigured,
    signOut,
  };
}
