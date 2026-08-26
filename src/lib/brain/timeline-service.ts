import type { TimelineEvent, TimelineEventType } from "@/lib/brain/types";

export function timelineDedupeKey(input: {
  type: TimelineEventType;
  associatedEntityId?: string | null;
  occurredAt: string;
}) {
  const day = input.occurredAt.slice(0, 10);
  return `${input.type}:${input.associatedEntityId ?? "member"}:${day}`;
}

export function mergeTimelineEvents(events: TimelineEvent[]) {
  const unique = new Map<string, TimelineEvent>();
  events.forEach((event) => {
    const existing = unique.get(event.dedupeKey);
    if (!existing || event.occurredAt > existing.occurredAt)
      unique.set(event.dedupeKey, event);
  });
  return [...unique.values()].sort((left, right) =>
    right.occurredAt.localeCompare(left.occurredAt),
  );
}
