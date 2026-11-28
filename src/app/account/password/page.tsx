"use client";
import { useState } from "react";
import { updatePassword } from "@/app/actions";
import { Brand } from "@/components/visuals";
import { Button } from "@/components/ui/button";
export default function PasswordPage() {
  const [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <main className="account">
      <Brand />
      <section className="list-panel">
        <h1>Set a new password</h1>
        <form
          className="editor"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setStatus("");
            const f = new FormData(e.currentTarget);
            try {
              const result = await updatePassword(String(f.get("password")));
              if (result.error) setStatus(result.error);
              else window.location.replace("/");
            } catch {
              setStatus("The password update could not be completed.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            New password
            <input
              type="password"
              name="password"
              minLength={8}
              maxLength={256}
              autoComplete="new-password"
              required
            />
          </label>
          {status && <p role="alert">{status}</p>}
          <Button disabled={busy}>Save password</Button>
        </form>
        <a className="text-link" href="/">
          Return to Memento
        </a>
      </section>
    </main>
  );
}
