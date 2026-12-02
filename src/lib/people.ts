import { z } from "zod";
export const personInput = z.object({
  name: z.string().trim().min(1, "Enter a name.").max(150),
  relationship: z.string().trim().max(120),
  email: z.union([z.literal(""), z.email().max(254)]),
  phone: z.string().trim().max(80),
  birthday: z.iso.date().nullable(),
  notes: z.string().trim().max(4000),
});
export type PersonInput = z.infer<typeof personInput>;
export type Person = PersonInput & { id: string; created: string; updated: string };
