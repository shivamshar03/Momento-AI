import "server-only";
import { db } from "./db";
import { deliver, type Delivery } from "./delivery";
import { createClient } from "@supabase/supabase-js";
import { embed, embeddingsEnabled } from "./ai";
import { logFailure } from "./http";

export async function processJobs(requestId = crypto.randomUUID()) {
  const sql = db();
  const lease = crypto.randomUUID();
  const jobs =
    await sql`update memento_jobs.queue set lease=${lease},available=now()+interval '2 minutes',attempts=attempts+1
    where key in (select key from memento_jobs.queue where available<=now() and (task<>'index' or ${embeddingsEnabled()}) order by case when task='push' then 0 when task='email' and event='Due' then 1 else 2 end, available limit 10 for update skip locked) returning *`;
  let finished = 0;
  await Promise.all(
    jobs.map(async (job) => {
      try {
        if (job.task === "delete") {
          const admin = createClient(
            process.env.SUPABASE_URL!,
            process.env.SUPABASE_SERVICE_ROLE_KEY!,
            { auth: { persistSession: false } },
          );
          const { error } = await admin.storage
            .from("memento-private")
            .remove([job.object_key]);
          if (error) throw error;
        } else if (job.task !== "index") {
          await deliver(job as Delivery);
        } else {
          const [record] =
            await sql`select title,content,url,collection from public.memories where id=${job.memory_id}`;
          if (record) {
            const vector = await embed(Object.values(record).join("\n"));
            // A concurrent edit invalidates the lease. Lock the memory first, matching the edit trigger's lock order.
            await sql.begin(async (tx) => {
              await tx`select id from public.memories where id=${job.memory_id} for update`;
              await tx`update public.memories set embedding=${JSON.stringify(vector)}::extensions.vector where id=${job.memory_id} and exists(select 1 from memento_jobs.queue where key=${job.key} and lease=${lease})`;
            });
          }
        }
        await sql`delete from memento_jobs.queue where key=${job.key} and lease=${lease}`;
        finished++;
      } catch (error) {
        logFailure(error, {
          requestId,
          endpoint: "/api/jobs/index",
          operation: "job.process",
        });
        await sql`update memento_jobs.queue set available=now()+least(attempts,60)*interval '1 minute',lease=null where key=${job.key} and lease=${lease}`;
      }
    }),
  );
  return { finished, pendingRetry: jobs.length - finished };
}
