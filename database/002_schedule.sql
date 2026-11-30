-- Run after the Vault entries memento_origin and memento_job_secret exist.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select cron.schedule('memento-deliver-reminders','* * * * *',$job$
  update public.memories set delivered=now()
  where kind='Reminder' and not done and due<=now() and delivered is null
$job$);

select cron.schedule('memento-index-and-clean','* * * * *',$job$
  -- Mark reminders due before checking the queue, regardless of which cron job
  -- starts first in this minute. The separate job remains for compatibility.
  update public.memories set delivered=now()
  where kind='Reminder' and not done and due<=now() and delivered is null;

  select net.http_post(
    url => (select decrypted_secret from vault.decrypted_secrets where name='memento_origin')||'/api/jobs/index',
    headers => jsonb_build_object('Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='memento_job_secret')),
    body => '{}'::jsonb, timeout_milliseconds => 50000
  ) where exists(select 1 from memento_jobs.queue where available<=now())
$job$);
