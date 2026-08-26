import { applyProgrammeGuardrails } from "@/lib/training/engine";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { ProgrammeProposal } from "@/lib/training/types";

export async function activateProgrammeProposal(proposal: ProgrammeProposal) {
  if (!isSupabaseConfigured()) {
    throw new Error("Connect Supabase before activating a programme.");
  }
  const validated = applyProgrammeGuardrails(proposal);
  const { data, error } = await createClient().rpc("activate_programme_from_proposal", {
    p_proposal: validated,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

export async function activateProgrammeTemplate(templateSlug: string) {
  if (!isSupabaseConfigured()) {
    throw new Error("Connect Supabase before activating a programme.");
  }
  const supabase = createClient();
  const { data: template, error: templateError } = await supabase
    .from("programme_templates")
    .select("proposal")
    .eq("slug", templateSlug)
    .eq("is_active", true)
    .maybeSingle();
  if (templateError) throw new Error(templateError.message);
  if (!template) throw new Error("That programme template is not available.");
  return activateProgrammeProposal(
    applyProgrammeGuardrails((template as { proposal: ProgrammeProposal }).proposal),
  );
}
