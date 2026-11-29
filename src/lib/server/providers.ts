import "server-only";
import { HttpError } from "./http";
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
  try {
    const configured: unknown = JSON.parse(
      process.env.MEMENTO_LLM_PROVIDERS?.trim() || "{}",
    );
    if (
      !configured ||
      typeof configured !== "object" ||
      Array.isArray(configured)
    )
      throw new Error();
    for (const [name, base] of Object.entries(configured)) {
      if (entries.has(name)) continue;
      if (typeof base !== "string" || !/^[\w -]{1,50}$/.test(name))
        throw new Error();
      const url = new URL(base);
      if (
        url.protocol !== "https:" ||
        url.username ||
        url.password ||
        url.hash ||
        url.search
      )
        throw new Error();
      entries.set(name, base.replace(/\/+$/, ""));
    }
  } catch {
    throw new HttpError(
      503,
      "AI provider configuration is invalid. Contact your administrator.",
      "configuration",
    );
  }
  return entries;
}
export function providerBase(name: string) {
  const base = providers().get(name);
  if (!base) throw new HttpError(400, "Choose an available AI provider.");
  return base;
}
