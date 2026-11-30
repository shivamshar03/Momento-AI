import { sendNotification } from "web-push";
import { identity, HttpError } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { handle, protectMutation } from "@/lib/server/http";
import { endpointSchema } from "@/lib/push";

export function POST(req: Request) {
  return handle(async () => {
    protectMutation(req);
    const { user } = await identity(req, "push");
    const endpoint = endpointSchema.parse((await req.json()).endpoint);
    const [device] = await db()`select id,endpoint,p256dh,auth_key from memento_jobs.devices where owner=${user.id} and endpoint=${endpoint}`;
    if (!device) throw new HttpError(404, "This device is not registered. Enable notifications again.");
    const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env;
    if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !VAPID_SUBJECT)
      throw new HttpError(503, "Mobile notifications need server push credentials.");
    try {
      await sendNotification({ endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth_key } },
        JSON.stringify({ test: true }),
        { TTL: 60, timeout: 9000, vapidDetails: { subject: VAPID_SUBJECT, publicKey: VAPID_PUBLIC_KEY, privateKey: VAPID_PRIVATE_KEY } });
    } catch (error) {
      if ([404, 410].includes((error as { statusCode?: number }).statusCode || 0)) {
        await db()`delete from memento_jobs.devices where id=${device.id} and owner=${user.id}`;
        throw new HttpError(410, "This device's subscription expired. Turn notifications off and enable them again.");
      }
      throw error;
    }
    return { sent: true };
  }, req);
}
