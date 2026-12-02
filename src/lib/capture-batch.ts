import { z } from "zod";
import { inputSchema } from "./memory";
export const captureInput = inputSchema.refine((item) => item.kind !== "File", "Attachments are not supported in AI capture.");
export const captureBatch = z.array(captureInput).min(1).max(10);
export const capturePreviewRequest = z.object({ text: z.string().trim().min(1).max(12000), timezone: z.string().min(1).max(100).refine((zone) => { try { new Intl.DateTimeFormat("en", { timeZone: zone }); return true; } catch { return false; } }, "Invalid time zone.") });
