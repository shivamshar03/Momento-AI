import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { personInput, personRecord } from "@/lib/people";
import { conversationSearchPattern } from "@/lib/conversations";
import { missingPeopleProfileColumns, missingPeopleAiConsentColumn } from "@/lib/schema-compat";
const baseFields = "id,name,relationship,email,phone,birthday,notes,created,updated";
const profileFields = baseFields + ",anniversary,occupation,interests";
const allFields = profileFields + ",allow_ai";
export function GET(req: Request) { return handle(async () => {
  const { user, client } = await identity(req);
  const params = new URL(req.url).searchParams;
  const query = z.string().trim().max(120).parse(params.get("q") || "");
  const page = z.coerce.number().int().min(0).max(10000).parse(params.get("page") || 0);
  function load(fields: string) {
    let request = client.from("people").select(fields).eq("owner", user.id);
    if (query) request = request.ilike("name", conversationSearchPattern(query));
    return request.order("updated", { ascending: false }).order("id", { ascending: true }).range(page * 20, page * 20 + 20);
  }
  let result = await load(allFields), extended = true, consent = true;
  if (result.error && missingPeopleAiConsentColumn(result.error)) { consent = false; result = await load(profileFields); }
  if (result.error && missingPeopleProfileColumns(result.error)) { extended = false; consent = false; result = await load(baseFields); }
  if (result.error) throw new HttpError(503, "People could not be loaded. Check workspace setup.");
  const rows = result.data.map((item) => personRecord.parse(item));
  return { items: rows.slice(0, 20), nextPage: rows.length > 20 ? page + 1 : null, extended_fields_available: extended, ai_consent_available: consent };
}, req); }
export function POST(req: Request) { return handle(async () => {
  protectMutation(req); const { user, client } = await identity(req, "writable");
  const input = personInput.parse(await req.json());
  const { allow_ai, ...withoutConsent } = input;
  const { anniversary, occupation, interests, ...base } = withoutConsent;
  let result = await client.from("people").insert({ ...input, owner: user.id }).select(allFields).single();
  if (result.error && missingPeopleAiConsentColumn(result.error)) {
    if (allow_ai) throw new HttpError(503, "Apply database migration 015 before approving contact AI access.");
    result = await client.from("people").insert({ ...withoutConsent, owner: user.id }).select(profileFields).single();
  }
  if (result.error && missingPeopleProfileColumns(result.error)) {
    if (allow_ai) throw new HttpError(503, "Apply database migrations 014 and 015 before approving contact AI access.");
    if (anniversary || occupation || interests) throw new HttpError(503, "Apply database migration 014 before saving extended profile fields.");
    result = await client.from("people").insert({ ...base, owner: user.id }).select(baseFields).single();
  }
  if (result.error) throw new HttpError(503, "Person could not be saved."); return personRecord.parse(result.data);
}, req); }
