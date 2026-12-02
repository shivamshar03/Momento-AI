import { z } from "zod";
export const aiToolArguments = z.discriminatedUnion("name", [
  z.object({ name: z.literal("search_memories"), arguments: z.object({ query: z.string().trim().min(1).max(600) }).strict() }),
  z.object({ name: z.literal("list_due_reminders"), arguments: z.object({}).strict() }),
]);
export const readOnlyToolDefinitions = [
  { type: "function", function: { name: "search_memories", description: "Search the signed-in user's saved workspace records.", parameters: { type: "object", properties: { query: { type: "string", maxLength: 600 } }, required: ["query"], additionalProperties: false } } },
  { type: "function", function: { name: "list_due_reminders", description: "List the signed-in user's due, incomplete reminders.", parameters: { type: "object", properties: {}, additionalProperties: false } } },
] as const;
