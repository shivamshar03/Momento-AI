"use client";
import { useEffect, useState } from "react";
import { PreferenceFields, readPreferences } from "./preference-fields";
import type { Access, Preferences } from "@/lib/account";
import { json } from "@/lib/client/workspace";
import { Button } from "./ui/button";
import { message } from "./dialogs";

const controls: Record<keyof Access, string> = {
  active: "Workspace access",
  writable: "Create and edit memories",
  ai: "AI assistant",
  gmail: "Gmail updates",
  push: "Mobile notifications",
  admin: "Administrator",
};
type Member = Access & {
  owner: string;
  email: string;
  preferences: Preferences;
};
type Page = { users: Member[]; next: boolean; self: string };
export function AdminPanel() {
  const [page, setPage] = useState(0),
    [data, setData] = useState<Page | null>(null);
  const [revision, setRevision] = useState(0),
    [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(""),
    [error, setError] = useState("");
  useEffect(() => {
    let current = true;
    setData(null);
    setError("");
    json<Page>("/api/admin?page=" + page)
      .then((result) => {
        if (current) setData(result);
      })
      .catch((e) => {
        if (current) setError(message(e));
      });
    return () => {
      current = false;
    };
  }, [page, revision]);
  async function change(
    member: Member,
    edit:
      | { setting: keyof Access; enabled: boolean }
      | { preferences: Preferences },
  ) {
    setBusy(true);
    setStatus("");
    setError("");
    try {
      await json("/api/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ owner: member.owner, ...edit }),
      });
      const patch =
        "preferences" in edit ? edit : { [edit.setting]: edit.enabled };
      setData(
        (old) =>
          old && {
            ...old,
            users: old.users.map((m) =>
              m.owner === member.owner ? { ...m, ...patch } : m,
            ),
          },
      );
      setStatus(
        ("preferences" in edit ? "Preferences" : controls[edit.setting]) +
          " updated for " +
          member.email +
          ".",
      );
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="admin-pane">
      <p>Choose an account to manage its workspace and feature access.</p>
      {error && (
        <p role="alert">
          {error}{" "}
          <button
            className="text-link"
            onClick={() => setRevision((v) => v + 1)}
          >
            Reload
          </button>
        </p>
      )}
      {!data && !error && <p role="status">Loading accounts…</p>}
      {data?.users.map((m) => (
        <details key={m.owner}>
          <summary>
            <strong>{m.email}</strong>
            <small>
              {!m.active ? "Suspended" : m.admin ? "Administrator" : "Member"}
            </small>
          </summary>
          <fieldset disabled={busy}>
            {(Object.keys(controls) as (keyof Access)[]).map((key) => (
              <label key={key}>
                <input
                  type="checkbox"
                  checked={m[key]}
                  disabled={
                    m.owner === data.self &&
                    (key === "admin" || key === "active")
                  }
                  onChange={(e) =>
                    change(m, { setting: key, enabled: e.target.checked })
                  }
                />
                {controls[key]}
              </label>
            ))}
          </fieldset>
          <details className="admin-preferences">
            <summary>Personal preferences</summary>
            <form
              className="editor"
              onSubmit={(e) => {
                e.preventDefault();
                void change(m, {
                  preferences: readPreferences(new FormData(e.currentTarget)),
                });
              }}
            >
              <fieldset disabled={busy} className="editor">
                <PreferenceFields preferences={m.preferences} showAiMemoryConsent={false} />
                <Button>Save preferences</Button>
              </fieldset>
            </form>
          </details>
        </details>
      ))}
      {data && (page > 0 || data.next) && (
        <footer>
          <Button
            variant="outline"
            disabled={busy || !page}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            disabled={busy || !data.next}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </footer>
      )}
      {status && (
        <p role="status" className="settings-status">
          {status}
        </p>
      )}
    </div>
  );
}
