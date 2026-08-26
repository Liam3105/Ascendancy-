import { createClient } from "@/lib/supabase/client";
import type {
  CoachConversationState,
  CoachMessage,
  ProgrammeProposal,
  ProposalStatus,
} from "@/lib/training/types";

type JsonRecord = Record<string, unknown>;

export interface PersistedCoachConversation {
  id: string;
  state: CoachConversationState;
  proposalRecordId: string | null;
  accepted: boolean;
}

interface ConversationRecord {
  id: string;
  collected_inputs: JsonRecord;
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function mapMessage(record: Record<string, unknown>): CoachMessage {
  return {
    id: String(record.id),
    role: record.role === "user" ? "user" : "coach",
    content: String(record.content),
    createdAt: String(record.created_at),
  };
}

function mapProposal(value: unknown): ProgrammeProposal | null {
  return isRecord(value) ? (value as unknown as ProgrammeProposal) : null;
}

export async function loadLatestCoachConversation(
  userId: string,
): Promise<PersistedCoachConversation | null> {
  const supabase = createClient();
  const { data: conversation, error: conversationError } = await supabase
    .from("coach_conversations")
    .select("id, collected_inputs")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (conversationError) throw new Error(conversationError.message);
  if (!conversation) return null;

  const current = conversation as ConversationRecord;
  const [messagesResult, proposalsResult] = await Promise.all([
    supabase
      .from("coach_messages")
      .select("id, role, content, created_at")
      .eq("user_id", userId)
      .eq("conversation_id", current.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("programme_proposals")
      .select("id, proposal, status")
      .eq("user_id", userId)
      .eq("conversation_id", current.id)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (messagesResult.error) throw new Error(messagesResult.error.message);
  if (proposalsResult.error) throw new Error(proposalsResult.error.message);

  const proposalRecord = proposalsResult.data as Record<string, unknown> | null;
  const proposal = proposalRecord ? mapProposal(proposalRecord.proposal) : null;
  return {
    id: current.id,
    state: {
      messages: (messagesResult.data ?? []).map((message) =>
        mapMessage(message as Record<string, unknown>),
      ),
      collected: current.collected_inputs as CoachConversationState["collected"],
      proposal,
    },
    proposalRecordId: proposalRecord ? String(proposalRecord.id) : null,
    accepted:
      proposalRecord?.status === "accepted" || proposalRecord?.status === "applied",
  };
}

export async function createCoachConversation(input: {
  userId: string;
  context: "programme_creation" | "programme_change";
  welcomeMessage: CoachMessage;
}) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("coach_conversations")
    .insert({
      user_id: input.userId,
      context: input.context,
      collected_inputs: {},
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  const id = String((data as { id: string }).id);
  await saveCoachMessage({
    conversationId: id,
    userId: input.userId,
    message: input.welcomeMessage,
  });
  return id;
}

export async function saveCoachMessage(input: {
  conversationId: string;
  userId: string;
  message: CoachMessage;
  structuredPayload?: JsonRecord;
}) {
  const { error } = await createClient()
    .from("coach_messages")
    .insert({
      conversation_id: input.conversationId,
      user_id: input.userId,
      role: input.message.role,
      content: input.message.content,
      structured_payload: input.structuredPayload ?? null,
    });
  if (error) throw new Error(error.message);
}

export async function updateCoachConversation(input: {
  conversationId: string;
  userId: string;
  collected: CoachConversationState["collected"];
}) {
  const { error } = await createClient()
    .from("coach_conversations")
    .update({ collected_inputs: input.collected })
    .eq("id", input.conversationId)
    .eq("user_id", input.userId);
  if (error) throw new Error(error.message);
}

export async function saveProgrammeProposal(input: {
  id?: string | null;
  userId: string;
  conversationId: string;
  proposal: ProgrammeProposal;
  status: ProposalStatus;
  requestedChange?: string | null;
  programmeId?: string | null;
}) {
  const supabase = createClient();
  const payload = {
    status: input.status,
    proposal: input.proposal,
    validation_summary: { source: "coach", schema: "passed" },
    requested_change: input.requestedChange ?? null,
    programme_id: input.programmeId ?? null,
    ...(input.status === "accepted" || input.status === "applied"
      ? { accepted_at: new Date().toISOString() }
      : {}),
  };
  const result = input.id
    ? await supabase
        .from("programme_proposals")
        .update(payload)
        .eq("id", input.id)
        .eq("user_id", input.userId)
        .select("id")
        .single()
    : await supabase
        .from("programme_proposals")
        .insert({
          user_id: input.userId,
          conversation_id: input.conversationId,
          ...payload,
        })
        .select("id")
        .single();
  if (result.error) throw new Error(result.error.message);
  return String((result.data as { id: string }).id);
}

export async function saveProgrammeRevision(input: {
  userId: string;
  programmeId: string;
  before: ProgrammeProposal;
  after: ProgrammeProposal;
  reason: string;
}) {
  const supabase = createClient();
  const { data, error: sequenceError } = await supabase
    .from("programme_revisions")
    .select("revision_number")
    .eq("user_id", input.userId)
    .eq("programme_id", input.programmeId)
    .order("revision_number", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (sequenceError) throw new Error(sequenceError.message);

  const revisionNumber =
    Number((data as { revision_number?: number } | null)?.revision_number ?? 0) + 1;
  const { error } = await supabase.from("programme_revisions").insert({
    user_id: input.userId,
    programme_id: input.programmeId,
    revision_number: revisionNumber,
    source: "coach",
    reason: input.reason.slice(0, 1_000),
    before_snapshot: input.before,
    after_snapshot: input.after,
    approved_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
}
