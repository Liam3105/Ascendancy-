/** A small, testable guard used by mutation hooks before sending user-owned data. */
export function isOwnedByUser(
  record: { userId: string } | { user_id: string },
  userId: string | undefined,
) {
  if (!userId) return false;
  return "userId" in record ? record.userId === userId : record.user_id === userId;
}
