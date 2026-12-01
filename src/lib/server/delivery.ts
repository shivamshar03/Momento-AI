import "server-only";
import { sendNotification } from "web-push";
import { mailbox } from "./gmail";
import { db } from "./db";
import { unseal } from "./secrets";
import { preferencesSchema } from "../account";

type Delivery = {
  key: string;
  task: string;
  owner: string;
  device: string;
  connection: string;
  event: string;
  title: string;
  details: string | null;
  due: Date | null;
  memory_id: string;
};
export async function deliver(job: Delivery) {
  const sql = db();
  if (job.event === "Due") {
    const [current] =
      await sql`select id from public.memories where id=${job.memory_id} and owner=${job.owner} and not done and due=${job.due} and delivered is not null`;
    if (!current) return;
  }
  if (job.task === "email") {
    const [account] =
      await sql`select gmail_address,gmail_secret from memento_jobs.accounts
      where owner=${job.owner} and gmail_connection=${job.connection} and active and gmail
      and (case when ${job.event}='Due' then email_due else email_activity end)`;
    if (!account) return;
    const address = account.gmail_address;
    const smtp = mailbox(
      address,
      unseal(account.gmail_secret, job.owner + ":gmail"),
    );
    const title = job.title.replace(/[\r\n]/g, " ");
    await smtp.sendMail({
      from: address,
      to: address,
      messageId: "<" + job.key + "@memento.local>",
      subject: "Memento · " + job.event + " · " + title,
      text: [
        job.event + " in your Memento workspace",
        title,
        job.due && "Due " + new Date(job.due).toUTCString(),
        job.details,
      ]
        .filter(Boolean)
        .join("\n"),
    });
    return;
  }
  const [device] =
    await sql`select d.endpoint,d.p256dh,d.auth_key,a.preferences from memento_jobs.devices d
    join memento_jobs.accounts a on a.owner=d.owner where d.id=${job.device} and d.owner=${job.owner} and a.active and a.push`;
  if (!device) return;
  const parsed = preferencesSchema.safeParse(device.preferences);
  const preferences = parsed.success ? parsed.data : preferencesSchema.parse({});
  try {
    await sendNotification(
      {
        endpoint: device.endpoint,
        keys: { p256dh: device.p256dh, auth: device.auth_key },
      },
      JSON.stringify({ tag: `reminder:${job.memory_id}`, id: job.memory_id, due: job.due, title: preferences.notificationDetails ? job.title : undefined, snoozeMinutes: preferences.snoozeMinutes }),
      {
        TTL: 3600,
        timeout: 9000,
        vapidDetails: {
          subject: process.env.VAPID_SUBJECT!,
          publicKey: process.env.VAPID_PUBLIC_KEY!,
          privateKey: process.env.VAPID_PRIVATE_KEY!,
        },
      },
    );
  } catch (e) {
    if (![404, 410].includes((e as { statusCode: number }).statusCode)) throw e;
    await sql`delete from memento_jobs.devices where id=${job.device}`;
  }
}
export type { Delivery };
