import { identity, HttpError } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { handle, protectMutation } from "@/lib/server/http";
import { endpointSchema, subscriptionSchema } from "@/lib/push";
export function POST(req: Request) {
  return handle(async () => {
    protectMutation(req);
    const { user } = await identity(req, "push");
    if (
      !process.env.VAPID_PUBLIC_KEY ||
      !process.env.VAPID_PRIVATE_KEY ||
      !process.env.VAPID_SUBJECT
    )
      throw new HttpError(
        503,
        "Mobile notifications need server push credentials.",
      );
    const { endpoint, keys } = subscriptionSchema.parse(await req.json());
    const rows =
      await db()`insert into memento_jobs.devices(owner,endpoint,p256dh,auth_key)
      values(${user.id},${endpoint},${keys.p256dh},${keys.auth}) on conflict(endpoint)
      do update set p256dh=excluded.p256dh,auth_key=excluded.auth_key where memento_jobs.devices.owner=excluded.owner returning id`;
    if (!rows.length)
      throw new HttpError(
        409,
        "This device is linked to another account. Reset its browser notification subscription.",
      );
    return { subscribed: true };
  }, req);
}
export function DELETE(req: Request) {
  return handle(async () => {
    protectMutation(req);
    const { user } = await identity(req);
    const endpoint = endpointSchema.parse((await req.json()).endpoint);
    await db()`delete from memento_jobs.devices where owner=${user.id} and endpoint=${endpoint}`;
    return { subscribed: false };
  }, req);
}
