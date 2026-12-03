/** Only downgrade explicitly recognized, named schema-cache/migration errors. */
export function missingConversationSearch(error: { code?: string; message?: string } | null | undefined) {
  return Boolean(error && ["PGRST202", "42883"].includes(error.code || "") && error.message?.toLowerCase().includes("memento_search_conversations"));
}
export function missingAiSourceColumn(error: { code?: string; message?: string } | null | undefined) {
  return Boolean(error && ["PGRST204", "42703"].includes(error.code || "") && error.message?.toLowerCase().includes("ai_source_ids"));
}
export function legacyPage<T>(rows: T[], page: number) {
  const start = page * 20;
  return { items: rows.slice(start, start + 20), nextPage: rows.length > start + 20 ? page + 1 : null, limited: true };
}
export function missingAiMemorySearch(error: { code?: string; message?: string } | null | undefined) {
  return Boolean(error && ["PGRST202", "42883"].includes(error.code || "") && error.message?.toLowerCase().includes("memento_search_ai_memories"));
}
export function missingPeopleProfileColumns(error: { code?: string; message?: string } | null | undefined) {
  return Boolean(error && ["PGRST204", "42703"].includes(error.code || "") && /\b(occupation|interests|anniversary)\b/i.test(error.message || ""));
}
export function missingPeopleAiConsentColumn(error: { code?: string; message?: string } | null | undefined) {
  return Boolean(error && ["PGRST204", "42703"].includes(error.code || "") && /\ballow_ai\b/i.test(error.message || ""));
}
export function missingPeopleSourceColumn(error: { code?: string; message?: string } | null | undefined) {
  return Boolean(error && ["PGRST204", "42703"].includes(error.code || "") && error.message?.toLowerCase().includes("people_source_ids"));
}

export function missingGoalClassification(error: { code?: string; message?: string } | null | undefined) {
  return Boolean(error && ["PGRST204", "42703"].includes(error.code || "") && /\b(priority|horizon)\b/i.test(error.message || ""));
}

export function missingHabitSchedule(error: { code?: string; message?: string } | null | undefined) {
  return Boolean(error && ["PGRST204", "42703"].includes(error.code || "") && /\bschedule_mask\b/i.test(error.message || ""));
}
