import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { personInput, personRecord, personProfileChanges } from "@/lib/people";
import { missingPeopleProfileColumns, missingPeopleAiConsentColumn } from "@/lib/schema-compat";
const baseFields = "id,name,relationship,email,phone,birthday,notes,created,updated";
const profileFields = baseFields + ",anniversary,occupation,interests";
const allFields = profileFields + ",allow_ai";
type Context = { params: Promise<{ id: string }> };
export function PATCH(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { user, client } = await identity(req, "writable");
  const id = z.string().uuid().parse((await ctx.params).id), raw: unknown = await req.json(), input = personInput.parse(raw), updated = new Date().toISOString();
  const { allow_ai, anniversary, occupation, interests, ...base } = input;
  const { allow_ai: _allow, ...oldProfile } = personProfileChanges(raw, input);
  void _allow;
  const profile = personProfileChanges(raw, input);
  // Older clients omit new fields. An ordinary edit must preserve them.
  let result = await client.from("people").update({ ...base, ...profile, updated }).eq("id", id).eq("owner", user.id).select(allFields).maybeSingle();
  if (result.error && missingPeopleAiConsentColumn(result.error)) {
    if (allow_ai) throw new HttpError(503, "Apply database migration 015 before approving contact AI access.");
    result = await client.from("people").update({ ...base, ...oldProfile, updated }).eq("id", id).eq("owner", user.id).select(profileFields).maybeSingle();
  }
  if (result.error && missingPeopleProfileColumns(result.error)) {
    if (allow_ai) throw new HttpError(503, "Apply database migrations 014 and 015 before approving contact AI access.");
    if (anniversary || occupation || interests) throw new HttpError(503, "Apply database migration 014 before saving extended profile fields.");
    result = await client.from("people").update({ ...base, updated }).eq("id", id).eq("owner", user.id).select(baseFields).maybeSingle();
  }
  if (result.error) throw new HttpError(503, "Person could not be updated."); if (!result.data) throw new HttpError(404, "Person not found."); return personRecord.parse(result.data);
}, req); }
export function DELETE(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { user, client } = await identity(req, "writable");
  const id = z.string().uuid().parse((await ctx.params).id);
  const { data, error } = await client.from("people").delete().eq("id", id).eq("owner", user.id).select("id").maybeSingle();
  if (error) throw new HttpError(503, "Person could not be deleted."); if (!data) throw new HttpError(404, "Person not found."); return { deleted: true };
}, req); }
