import "server-only";
import { aiToolArguments, reminderProposalArguments, deletionProposalArguments, updateProposalArguments } from "../ai-tool-schema";
import { dueReminders } from "./repository";
import type { Memory } from "../memory";
import { HttpError } from "./auth";

/** Tools receive the owner from authenticated server context, never model input. */
export async function executeReadOnlyTool(owner: string, name: string, rawArguments: string, search: (owner: string, query: string) => Promise<Memory[]>) {
  if (rawArguments.length > 2000) throw new HttpError(502, "AI tool arguments are too large.");
  let args: unknown;
  try { args = JSON.parse(rawArguments); } catch { throw new HttpError(502, "Invalid AI tool arguments."); }
  const parsed = aiToolArguments.safeParse({ name, arguments: args });
  if (!parsed.success) throw new HttpError(502, "Invalid or unsupported AI tool request.");
  return parsed.data.name === "search_memories" ? (await search(owner, parsed.data.arguments.query)).slice(0, 4) : dueReminders(owner);
}

/** Construct a validated draft only; the caller must require explicit review and save. */
export function prepareReminderProposal(rawArguments: string) {
  if (rawArguments.length > 6000) throw new HttpError(502, "AI reminder proposal is too large.");
  let value: unknown;
  try { value = JSON.parse(rawArguments); } catch { throw new HttpError(502, "Invalid AI reminder proposal."); }
  const parsed = reminderProposalArguments.safeParse(value);
  if (!parsed.success) throw new HttpError(502, "The AI provider returned an invalid reminder proposal.");
  return { ...parsed.data, kind: "Reminder" as const, url: "", done: false, pinned: false };
}

/** Validate the suggested ID; ownership is checked by the caller before review. */
export function parseDeletionProposal(rawArguments: string) {
  if (rawArguments.length > 2000) throw new HttpError(502, "AI deletion proposal is too large.");
  let value: unknown;
  try { value = JSON.parse(rawArguments); } catch { throw new HttpError(502, "Invalid AI deletion proposal."); }
  const parsed = deletionProposalArguments.safeParse(value);
  if (!parsed.success) throw new HttpError(502, "The AI provider returned an invalid deletion proposal.");
  return parsed.data;
}

export function parseUpdateProposal(rawArguments: string) {
  if (rawArguments.length > 6000) throw new HttpError(502, "AI update proposal is too large.");
  let value: unknown;
  try { value = JSON.parse(rawArguments); } catch { throw new HttpError(502, "Invalid AI update proposal."); }
  const parsed = updateProposalArguments.safeParse(value);
  if (!parsed.success) throw new HttpError(502, "The AI provider returned an invalid update proposal.");
  return parsed.data;
}
