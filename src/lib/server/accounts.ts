import "server-only";
import { db } from "./db";
import { HttpError, inStage } from "./http";

export async function loadAccount(owner: string) {
  return inStage("account.load", async () => {
    const sql = db();
    const read = () => sql`select admin,active,writable,ai,gmail,push,
      preferences,provider,model,gmail_address,email_activity,email_due
      from memento_jobs.accounts where owner=${owner}`;
    let [account] = await read();
    if (!account) {
      // The owner comes from Supabase getUser. Existing permissions win every conflict.
      await inStage(
        "account.provision",
        () => sql`insert into memento_jobs.accounts(owner)
        select id from auth.users where id=${owner}
        on conflict(owner) do nothing`,
      );
      [account] = await read();
    }
    if (!account)
      throw new HttpError(
        503,
        "Your workspace account could not be initialized. Contact your administrator.",
        "account_provisioning",
      );
    return account;
  });
}
