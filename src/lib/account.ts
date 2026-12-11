import { z } from "zod";
import { collections } from "./memory";

export const preferencesSchema = z.object({
  name: z.string().trim().max(60).default(""),
  collection: z.enum(collections).default("Personal"),
  home: z
    .enum(["Overview", "All memories", "Reminders", "Pinned"])
    .default("Overview"),
  compact: z.boolean().default(false),
  notificationDetails: z.boolean().default(true),
  snoozeMinutes: z.number().int().min(1).max(1440).default(10),
  aiMemoryEnabled: z.boolean().default(false),
  aiMemorySemanticEnabled: z.boolean().default(false),
  aiToolsEnabled: z.boolean().default(false),
  aiMemoryAutoSuggest: z.boolean().default(false),
  peopleAiEnabled: z.boolean().default(false),
});
export type Preferences = z.infer<typeof preferencesSchema>;
export const defaults = preferencesSchema.parse({});
export const accessSchema = z.object({
  admin: z.boolean(),
  active: z.boolean(),
  writable: z.boolean(),
  ai: z.boolean(),
  gmail: z.boolean(),
  push: z.boolean(),
});
export type Access = z.infer<typeof accessSchema>;
export const deviceAccess: Access = {
  admin: false,
  active: true,
  writable: true,
  ai: true,
  gmail: false,
  push: false,
};
export const providerNames: Record<string, string> = {
  groq: "Groq",
  openai: "OpenAI",
  gemini: "Google Gemini",
  huggingface: "Hugging Face",
  openrouter: "OpenRouter",
  mistral: "Mistral",
};
export type Account = {
  /** Authenticated owner, used only to isolate browser-session UI state. */
  userId?: string;
  name: string;
  preferences: Preferences;
  access: Access;
  provider: string | null;
  model: string | null;
  gmailAddress: string | null;
  emailActivity: boolean;
  emailDue: boolean;
  providers: string[];
  pushKey: string | null;
};
