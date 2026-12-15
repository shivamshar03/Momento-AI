import { z } from "zod";
import type { Input, AiUpdateProposal } from "./memory";
export const conversationTitle = z.string().trim().min(1).max(150);
export const conversationQuestion = z.string().trim().min(1).max(600);
export type Conversation = { id: string; title: string; created: string; updated: string };
/** Keep the open conversation available when the history filter hides it. */
export function selectedConversation(list: Conversation[], selected: string | null, active: Conversation | null) {
  if (!selected) return null;
  return list.find((item) => item.id === selected) || (active?.id === selected ? active : null);
}

export type ConversationTurn = { id: string; question: string; answer: string; source_ids: string[]; created: string; ai_proposals?: Input[]; ai_update_proposals?: AiUpdateProposal[]; ai_deletion_proposals?: { id: string; title: string; kind: string }[]; ai_sources?: { id: string; title: string }[]; source_history_available?: boolean; people_sources?: { id: string; name: string }[]; people_source_history_available?: boolean };
/** Keep context bounded and preserve complete question/answer pairs. */
export function boundedContext<T extends { question: string; answer: string }>(turns: T[]) {
  return turns.slice(-8).map(({ question, answer }) => ({ question: question.slice(0, 600), answer: answer.slice(0, 2000) }));
}
/** Escape PostgreSQL LIKE wildcards so search input is treated as literal text. */
export function conversationSearchPattern(query: string) {
  return "%" + query.replace(/[\\%_]/g, "\\$&") + "%";
}
export const conversationSearch = z.string().trim().max(120);

/** Resolve only titles explicitly supplied by an owner-scoped query. */
export function resolveAiSourceTitles(ids: string[], visible: { id: string; title: string }[]) {
  const byId = new Map(visible.map((source) => [source.id, source.title]));
  return ids.flatMap((id) => { const title = byId.get(id); return title === undefined ? [] : [{ id, title }]; });
}

/** Prepare a bounded, clearly labeled exchange for explicit user review. */
export function conversationMemoryText(turn: Pick<ConversationTurn, "question" | "answer">) {
  const prefix = `User question:\n${turn.question}\nAssistant response (unverified):\n`;
  return (prefix + turn.answer.slice(0, Math.max(0, 12000 - prefix.length))).slice(0, 12000);
}

/** Resolve only people names returned by an owner-scoped query. */
export function resolvePeopleSourceNames(ids: string[], visible: { id: string; name: string }[]) {
  const byId = new Map(visible.map((source) => [source.id, source.name]));
  return ids.flatMap((id) => { const name = byId.get(id); return name === undefined ? [] : [{ id, name }]; });
}
