import "server-only";
import { HttpError } from "./auth";
const builtIn: Record<string, string> = {
  groq: "https://api.groq.com/openai/v1",
  openai: "https://api.openai.com/v1",
  gemini: "https://generativelanguage.googleapis.com/v1beta/openai",
  huggingface: "https://router.huggingface.co/v1",
  openrouter: "https://openrouter.ai/api/v1",
  mistral: "https://api.mistral.ai/v1",
};
export function providers(): Map<string, string> {
  const entries = new Map(Object.entries(builtIn));
  // Only operators configure destinations. Users select a provider and model.
  for (const [name, base] of Object.entries(
    JSON.parse(process.env.MEMENTO_LLM_PROVIDERS || "{}"),
  )) {
    if (
      typeof base !== "string" ||
      !/^[\w -]{1,50}$/.test(name) ||
      entries.has(name)
    )
      continue;
    const url = new URL(base);
    if (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.hash &&
      !url.search
    )
      entries.set(name, base.replace(/\/+$/, ""));
  }
  return entries;
}
export function providerBase(name: string) {
  const base = providers().get(name);
  if (!base) throw new HttpError(400, "Choose an available AI provider.");
  return base;
}
