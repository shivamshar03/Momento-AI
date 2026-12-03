import { z } from "zod";
import { currencies } from "./finance";
export const subscriptionInput = z.object({ name: z.string().trim().min(1).max(150), amount_minor: z.number().int().min(1).max(999999999999), currency: z.enum(currencies), frequency: z.enum(["weekly", "monthly", "yearly"]), renewal_date: z.iso.date(), cancelled: z.boolean(), notes: z.string().trim().max(2000) }).strict();
export type SubscriptionInput = z.infer<typeof subscriptionInput>;
export type Subscription = SubscriptionInput & { id: string; created: string; updated: string };
