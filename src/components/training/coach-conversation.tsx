"use client";

import { ArrowUp, Bot, Check, MessageCircle, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { getRememberedBrowserSession } from "@/lib/auth/browser-session";
import { extractExplicitMemoryCandidates } from "@/lib/brain/explicit-memory";
import { ProgrammeProposalCard } from "@/components/training/programme-proposal";
import { useAuth } from "@/hooks/use-auth";
import { useBrainData } from "@/hooks/use-brain-data";
import { useTrainingDataSource } from "@/hooks/use-training-data";
import {
  createCoachMessage,
  localCoachProvider,
  type CoachResponse,
} from "@/lib/training/ai-provider";
import {
  CoachApiError,
  requestCoachResponse,
  type RemoteCoachResponse,
} from "@/lib/training/coach-api";
import { buildCoachContext } from "@/lib/training/coach-context";
import { createProgrammeChangeProposal } from "@/lib/training/coach-response";
import { createMockProgrammeProposal } from "@/lib/training/mock-data";
import { activateProgrammeProposal } from "@/lib/training/programme-activation";
import {
  createCoachConversation,
  loadLatestCoachConversation,
  saveCoachMessage,
  saveProgrammeProposal,
  saveProgrammeRevision,
  updateCoachConversation,
} from "@/lib/training/coach-persistence";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type {
  CoachConversationState,
  ProgrammeChangeProposal,
  ProgrammeProposal,
} from "@/lib/training/types";

const initialState: CoachConversationState = {
  messages: [
    {
      id: "coach-welcome",
      role: "coach",
      content:
        "I’ll shape this around your actual schedule and priorities. What are you training for, how many days can you train, and what do you prefer or want to avoid?",
      createdAt: "2026-01-01T09:00:00.000Z",
    },
  ],
  collected: {},
  proposal: null,
};

export function CoachConversation() {
  const { user, isLoading: isAuthLoading } = useAuth();
  const referenceDate = useMemo(() => new Date(), []);
  const training = useTrainingDataSource(user?.id, referenceDate);
  const brain = useBrainData(user?.id, training.data, referenceDate);
  const [conversation, setConversation] =
    useState<CoachConversationState>(initialState);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [proposalRecordId, setProposalRecordId] = useState<string | null>(null);
  const [changeProposal, setChangeProposal] = useState<ProgrammeChangeProposal | null>(
    null,
  );
  const [input, setInput] = useState("");
  const [isResponding, setIsResponding] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isRestoring, setIsRestoring] = useState(Boolean(user));
  const [accepted, setAccepted] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const coachContext = buildCoachContext(training.data, brain.data);

  useEffect(() => {
    let cancelled = false;
    async function restoreConversation() {
      if (!user || !isSupabaseConfigured()) {
        if (!cancelled) {
          setConversation(initialState);
          setConversationId(null);
          setProposalRecordId(null);
          setAccepted(false);
          setIsRestoring(false);
        }
        return;
      }

      setIsRestoring(true);
      try {
        const stored = await loadLatestCoachConversation(user.id);
        if (cancelled) return;
        if (stored) {
          setConversation(stored.state.messages.length ? stored.state : initialState);
          setConversationId(stored.id);
          setProposalRecordId(stored.proposalRecordId);
          setAccepted(stored.accepted);
        } else {
          setConversation(initialState);
          setConversationId(null);
          setProposalRecordId(null);
          setAccepted(false);
        }
        setNotice(null);
      } catch {
        if (!cancelled) {
          setNotice(
            "Coach could not restore your saved conversation. You can still try again.",
          );
        }
      } finally {
        if (!cancelled) setIsRestoring(false);
      }
    }
    void restoreConversation();
    return () => {
      cancelled = true;
    };
  }, [user]);

  async function ensureConversation() {
    if (!user || !isSupabaseConfigured()) return null;
    if (conversationId) return conversationId;
    const id = await createCoachConversation({
      userId: user.id,
      context: conversation.proposal ? "programme_change" : "programme_creation",
      welcomeMessage: initialState.messages[0],
    });
    setConversationId(id);
    return id;
  }

  async function persistExplicitMemories(message: string) {
    const candidates = extractExplicitMemoryCandidates(message);
    if (!candidates.length || !user || !isSupabaseConfigured()) return;
    await Promise.all(candidates.map((candidate) => brain.saveMemory(candidate)));
  }

  async function sendMessage(message = input) {
    const trimmed = message.trim();
    if (!trimmed || isResponding || isRestoring) return;
    if (isAuthLoading) {
      setNotice("Your secure sign-in is still loading. Please try again in a moment.");
      return;
    }

    let accessToken: string | null = null;
    if (isSupabaseConfigured()) {
      const { data } = await createClient().auth.getSession();
      accessToken =
        data.session?.access_token ??
        getRememberedBrowserSession()?.access_token ??
        null;
    }

    setInput("");
    setIsResponding(true);
    setNotice(null);
    const userMessage = createCoachMessage("user", trimmed);
    try {
      const persistedConversationId = await ensureConversation();
      if (persistedConversationId && user) {
        await Promise.all([
          saveCoachMessage({
            conversationId: persistedConversationId,
            userId: user.id,
            message: userMessage,
          }),
          persistExplicitMemories(trimmed),
        ]);
      }

      if (conversation.proposal) {
        let revision: ProgrammeChangeProposal;
        try {
          const response = await requestCoachResponse({
            message: trimmed,
            history: [...conversation.messages, userMessage],
            currentProposal: conversation.proposal,
            context: coachContext,
            accessToken,
          });
          if (!response.proposal) {
            const coachMessage = createCoachMessage("coach", response.message);
            if (persistedConversationId && user) {
              await saveCoachMessage({
                conversationId: persistedConversationId,
                userId: user.id,
                message: coachMessage,
              });
            }
            setConversation((current) => ({
              ...current,
              messages: [...current.messages, userMessage, coachMessage],
            }));
            return;
          }
          revision = createProgrammeChangeProposal(
            conversation.proposal,
            response.proposal,
            response.message,
          );
        } catch (error) {
          if (
            !(error instanceof CoachApiError) ||
            error.code !== "COACH_NOT_CONFIGURED"
          ) {
            throw error;
          }
          const fallback = await localCoachProvider.generateProgrammeRevision({
            programme: conversation.proposal,
            request: trimmed,
            context: coachContext,
          });
          revision = fallback;
          setNotice(
            "Real AI coaching is not connected yet, so Coach used the local planning fallback.",
          );
        }
        const coachMessage = createCoachMessage("coach", revision.reason);
        if (persistedConversationId && user) {
          await saveCoachMessage({
            conversationId: persistedConversationId,
            userId: user.id,
            message: coachMessage,
            structuredPayload: { proposal: revision.proposed },
          });
          const persistedProposalId = await saveProgrammeProposal({
            userId: user.id,
            conversationId: persistedConversationId,
            proposal: revision.proposed,
            status: "proposed",
            requestedChange: trimmed,
          });
          setProposalRecordId(persistedProposalId);
        }
        setChangeProposal(revision);
        setConversation((current) => ({
          ...current,
          messages: [...current.messages, userMessage, coachMessage],
        }));
      } else {
        let response: CoachResponse | RemoteCoachResponse;
        try {
          response = await requestCoachResponse({
            message: trimmed,
            history: [...conversation.messages, userMessage],
            currentProposal: null,
            context: coachContext,
            accessToken,
          });
        } catch (error) {
          if (
            !(error instanceof CoachApiError) ||
            error.code !== "COACH_NOT_CONFIGURED"
          ) {
            throw error;
          }
          response = await localCoachProvider.generateResponse({
            message: trimmed,
            conversation,
            context: coachContext,
          });
          setNotice(
            "Real AI coaching is not connected yet, so Coach used the local planning fallback.",
          );
        }
        const coachMessage = createCoachMessage("coach", response.message);
        const nextCollected =
          "collected" in response ? response.collected : conversation.collected;
        const nextProposal = response.proposal ?? conversation.proposal;
        if (persistedConversationId && user) {
          await saveCoachMessage({
            conversationId: persistedConversationId,
            userId: user.id,
            message: coachMessage,
            ...(response.proposal
              ? { structuredPayload: { proposal: response.proposal } }
              : {}),
          });
          await updateCoachConversation({
            conversationId: persistedConversationId,
            userId: user.id,
            collected: nextCollected,
          });
          if (response.proposal) {
            const persistedProposalId = await saveProgrammeProposal({
              userId: user.id,
              conversationId: persistedConversationId,
              proposal: response.proposal,
              status: "proposed",
              requestedChange: trimmed,
            });
            setProposalRecordId(persistedProposalId);
          }
        }
        setConversation((current) => ({
          messages: [...current.messages, userMessage, coachMessage],
          collected: nextCollected,
          proposal: nextProposal,
        }));
      }
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "The Coach could not prepare that change.",
      );
    } finally {
      setIsResponding(false);
    }
  }

  function askCoach(prompt: string) {
    setInput(prompt);
    inputRef.current?.focus();
  }

  async function saveProposal(status: "draft" | "accepted") {
    const proposal = changeProposal?.proposed ?? conversation.proposal;
    if (!proposal) return;
    setIsSaving(true);
    try {
      const persistedConversationId = await ensureConversation();
      let persistedProposalId = proposalRecordId;
      if (status === "draft" && persistedConversationId && user) {
        persistedProposalId = await saveProgrammeProposal({
          id: proposalRecordId,
          userId: user.id,
          conversationId: persistedConversationId,
          proposal,
          status,
        });
        setProposalRecordId(persistedProposalId);
      }
      if (status === "accepted") {
        const programmeId = isSupabaseConfigured()
          ? await activateProgrammeProposal(proposal)
          : null;
        if (persistedConversationId && user && programmeId) {
          const appliedProposalId = await saveProgrammeProposal({
            id: persistedProposalId,
            userId: user.id,
            conversationId: persistedConversationId,
            proposal,
            status: "applied",
            programmeId,
          });
          setProposalRecordId(appliedProposalId);
          if (changeProposal) {
            await saveProgrammeRevision({
              userId: user.id,
              programmeId,
              before: changeProposal.current,
              after: proposal,
              reason: changeProposal.reason,
            });
          }
        }
        setConversation((current) => ({ ...current, proposal }));
        setChangeProposal(null);
        setAccepted(true);
        setNotice(
          isSupabaseConfigured()
            ? "Programme activated. Block 1 is ready."
            : "Programme accepted locally. Connect Supabase to persist it for your account.",
        );
      } else {
        setNotice(
          isSupabaseConfigured()
            ? "Draft saved to your account."
            : "Draft saved for this local session.",
        );
      }
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "The proposal could not be saved.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  const proposal = changeProposal?.proposed ?? conversation.proposal;

  return (
    <div className="grid gap-5 pb-2 lg:grid-cols-[minmax(0,0.9fr)_minmax(360px,1.1fr)] lg:items-start">
      <section className="rounded-3xl border border-border bg-card p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="grid size-10 place-items-center rounded-2xl bg-emerald-400/10 text-emerald-300">
            <Bot className="size-5" />
          </span>
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
              Ascendancy Coach
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">
              Build a programme that fits
            </h1>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              The Coach makes a structured proposal. You approve meaningful programme
              changes before they apply.
            </p>
          </div>
        </div>
        <div className="mt-6 max-h-[52vh] space-y-3 overflow-y-auto pr-1">
          {conversation.messages.map((message) => (
            <div
              className={
                message.role === "coach"
                  ? "mr-5 rounded-2xl bg-white/[0.055] p-3.5"
                  : "ml-5 rounded-2xl bg-emerald-400/10 p-3.5"
              }
              key={message.id}
            >
              <p className="mb-1 text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                {message.role === "coach" ? "Ascendancy Coach" : "You"}
              </p>
              <p className="text-sm leading-6 text-foreground">{message.content}</p>
            </div>
          ))}
          {isResponding ? (
            <div className="mr-5 rounded-2xl bg-white/[0.055] p-3.5 text-sm text-muted-foreground">
              Coach is thinking…
            </div>
          ) : null}
        </div>
        {notice ? <p className="mt-4 text-sm text-emerald-300">{notice}</p> : null}
        <form
          className="mt-5 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void sendMessage();
          }}
        >
          <input
            className="h-12 min-w-0 flex-1 rounded-xl border border-border bg-black/20 px-3 text-sm outline-none transition focus:border-white/35"
            onChange={(event) => setInput(event.target.value)}
            placeholder="Tell Coach what you need…"
            ref={inputRef}
            value={input}
          />
          <Button
            aria-label="Send message"
            className="size-12 shrink-0 p-0"
            disabled={!input.trim() || isResponding || isRestoring || isAuthLoading}
            type="submit"
          >
            <ArrowUp className="size-4" />
          </Button>
        </form>
      </section>

      <div className="space-y-5">
        {changeProposal ? (
          <section className="rounded-3xl border border-amber-300/20 bg-card p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <RotateCcw className="mt-0.5 size-4 text-amber-200" />
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
                  Programme change
                </p>
                <h2 className="mt-1 text-xl font-semibold tracking-tight">
                  Current vs. proposed
                </h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {changeProposal.reason}
                </p>
              </div>
            </div>
            <div className="mt-5 space-y-2">
              {changeProposal.changes.length ? (
                changeProposal.changes.map((change) => (
                  <div
                    className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-xl bg-white/[0.045] p-3 text-sm"
                    key={change.label}
                  >
                    <span className="text-muted-foreground">{change.current}</span>
                    <span className="text-xs text-muted-foreground">
                      {change.label}
                    </span>
                    <span className="text-right font-medium text-emerald-300">
                      {change.proposed}
                    </span>
                  </div>
                ))
              ) : (
                <p className="rounded-xl bg-white/[0.045] p-3 text-sm text-muted-foreground">
                  Consistency is the recommendation for now. You can still request a
                  specific change.
                </p>
              )}
            </div>
            <Button
              className="mt-5 h-11 w-full"
              onClick={() => saveProposal("accepted")}
              type="button"
            >
              <Check className="mr-2 size-4" />
              Approve proposed change
            </Button>
          </section>
        ) : null}
        {proposal ? (
          <ProgrammeProposalCard
            accepted={accepted}
            isSaving={isSaving}
            onAccept={() => saveProposal("accepted")}
            onAskCoach={askCoach}
            onSaveDraft={() => saveProposal("draft")}
            proposal={proposal}
          />
        ) : (
          <section className="rounded-3xl border border-dashed border-border bg-card p-6 text-center">
            <MessageCircle className="mx-auto size-5 text-muted-foreground" />
            <p className="mt-3 text-sm font-medium">Your proposal will appear here</p>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              The Coach asks only for the missing details, then produces a validated
              plan for your review.
            </p>
          </section>
        )}
      </div>
    </div>
  );
}

export function DemoCoachStarter() {
  const [proposal, setProposal] = useState<ProgrammeProposal | null>(null);
  return (
    <Button onClick={() => setProposal(createMockProgrammeProposal())} type="button">
      Create demo proposal {proposal ? "ready" : ""}
    </Button>
  );
}
