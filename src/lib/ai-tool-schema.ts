import { z } from "zod";
export const aiToolArguments = z.discriminatedUnion("name", [
  z.object({ name: z.literal("search_memories"), arguments: z.object({ query: z.string().trim().min(1).max(600) }).strict() }),
  z.object({ name: z.literal("list_due_reminders"), arguments: z.object({}).strict() }),
]);
export const readOnlyToolDefinitions = [
  { type: "function", function: { name: "search_memories", description: "Search the signed-in user's saved workspace records.", parameters: { type: "object", properties: { query: { type: "string", maxLength: 600 } }, required: ["query"], additionalProperties: false } } },
  { type: "function", function: { name: "list_due_reminders", description: "List the signed-in user's due, incomplete reminders.", parameters: { type: "object", properties: {}, additionalProperties: false } } },
] as const;

export const reminderProposalArguments = z.object({
  title: z.string().trim().min(1).max(150),
  content: z.string().trim().max(4000),
  collection: z.enum(["Work", "Personal", "Ideas", "Learning"]),
  due: z.string().datetime(),
}).strict();
export const reminderProposalDefinition = {
  type: "function", function: {
    name: "propose_reminder",
    description: "Prepare a reminder draft for the user to review. It will not be saved. Use only when an unambiguous due date and time are given.",
    parameters: { type: "object", properties: { title: { type: "string", maxLength: 150 }, content: { type: "string", maxLength: 4000 }, collection: { type: "string", enum: ["Work", "Personal", "Ideas", "Learning"] }, due: { type: "string", description: "Unambiguous UTC ISO 8601 date and time ending in Z" } }, required: ["title", "content", "collection", "due"], additionalProperties: false },
  },
} as const;

export const deletionProposalArguments = z.object({ memory_id: z.string().uuid() }).strict();
export const deletionProposalDefinition = {
  type: "function", function: {
    name: "propose_memory_deletion",
    description: "Propose a saved workspace record for deletion review. Nothing is deleted; the user must confirm deletion. Use only a record ID obtained from a search result.",
    parameters: { type: "object", properties: { memory_id: { type: "string", description: "UUID of a workspace record from a tool result" } }, required: ["memory_id"], additionalProperties: false },
  },
} as const;

const updateChanges = z.object({
  title: z.string().trim().min(1).max(150).optional(),
  content: z.string().trim().max(24000).optional(),
  collection: z.enum(["Work", "Personal", "Ideas", "Learning"]).optional(),
  url: z.string().max(2048).optional(),
  due: z.string().datetime().nullable().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, "At least one change is required.");
export const updateProposalArguments = z.object({ memory_id: z.string().uuid(), changes: updateChanges }).strict();
export const updateProposalDefinition = {
  type: "function", function: {
    name: "propose_memory_update",
    description: "Propose changes to an existing workspace record already supplied in sources. This does not save changes; user review and confirmation are required. Do not change record type.",
    parameters: { type: "object", properties: { memory_id: { type: "string", description: "UUID of a source record" }, changes: { type: "object", properties: { title: { type: "string", maxLength: 150 }, content: { type: "string", maxLength: 24000 }, collection: { type: "string", enum: ["Work", "Personal", "Ideas", "Learning"] }, url: { type: "string", maxLength: 2048 }, due: { type: ["string", "null"], description: "Unambiguous UTC ISO date or null" } }, additionalProperties: false } }, required: ["memory_id", "changes"], additionalProperties: false },
  },
} as const;
