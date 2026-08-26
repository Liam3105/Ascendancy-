import type { CoachContext } from "@/lib/training/coach-context";
import type { CoachMessage, ProgrammeProposal } from "@/lib/training/types";

export interface RemoteCoachRequest {
  message: string;
  history: CoachMessage[];
  currentProposal: ProgrammeProposal | null;
  context: CoachContext;
  accessToken: string | null;
}

export interface RemoteCoachResponse {
  message: string;
  proposal: ProgrammeProposal | null;
}

export class CoachApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
    this.name = "CoachApiError";
  }
}

export async function requestCoachResponse(
  request: RemoteCoachRequest,
): Promise<RemoteCoachResponse> {
  const { accessToken, ...requestBody } = request;
  const response = await fetch("/api/coach/respond", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify(requestBody),
  });

  const responseBody: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = responseBody as { code?: string; message?: string } | null;
    throw new CoachApiError(
      error?.message ?? "Coach is unavailable. Please try again.",
      error?.code ?? "COACH_UNAVAILABLE",
    );
  }

  return responseBody as RemoteCoachResponse;
}
