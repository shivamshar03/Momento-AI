"use client";
import { useEffect, useState, type FormEvent } from "react";
import { PreferenceFields, readPreferences } from "./preference-fields";
import { providerNames } from "@/lib/account";
import { useWorkspace, json } from "@/lib/client/workspace";
import {
  syncPush,
  testPush,
  enablePush,
  disablePush,
  pushSupported,
} from "@/lib/client/mobile";
import { signOut } from "@/app/actions";
import { Button } from "./ui/button";
import { AppearanceSettings } from "./appearance-settings";
import { message } from "./dialogs";

type InstallPrompt = Event & {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};
export function useInstall() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  useEffect(() => {
    const capture = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    };
    const clear = () => setPrompt(null);
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", clear);
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    return () => {
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", clear);
    };
  }, []);
  return (
    prompt &&
    (async () => {
      await prompt.prompt();
      await prompt.userChoice;
      setPrompt(null);
    })
  );
}

export function AccountSettings({
  install,
}: {
  install: (() => Promise<void>) | null;
}) {
  const { managed, account, preferences, access, load } = useWorkspace();
  const [section, setSection] = useState("Preferences");
  const [busy, setBusy] = useState(false),
    [status, setStatus] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  useEffect(() => {
    if (!managed || !access.push || !account?.pushKey) return;
    syncPush(account.pushKey)
      .then(setSubscribed)
      .catch((error) => setStatus(message(error)));
  }, [managed, access.push, account?.pushKey]);
  async function run(fn: () => Promise<void>, notice: string) {
    setBusy(true);
    setStatus("");
    try {
      await fn();
      setStatus(notice);
    } catch (e) {
      setStatus(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function save(body: object) {
    await json("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    await load(true);
  }
  function submit(
    e: FormEvent<HTMLFormElement>,
    action: (f: FormData) => Promise<void>,
    notice: string,
  ) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    void run(async () => {
      await action(data);
      form
        .querySelectorAll<HTMLInputElement>('input[type="password"]')
        .forEach((input) => {
          input.value = "";
        });
    }, notice);
  }
  const sections = [
    "Preferences",
    ...(managed ? ["Connections"] : []),
    "Mobile",
  ];
  return (
    <div className="settings-pane">
      <nav aria-label="Settings sections" className="settings-tabs">
        {sections.map((item) => (
          <button
            key={item}
            aria-pressed={section === item}
            disabled={busy}
            onClick={() => {
              setSection(item);
              setStatus("");
            }}
          >
            {item}
          </button>
        ))}
      </nav>
      <fieldset disabled={busy}>
        {section === "Preferences" && (
          <>
            <AppearanceSettings />
            <form
              className="editor"
              onSubmit={(e) =>
                submit(
                  e,
                  async (f) => {
                    const value = readPreferences(f);
                    if (managed)
                      await save({ action: "preferences", preferences: value });
                    else {
                      localStorage.setItem(
                        "memento.preferences",
                        JSON.stringify(value),
                      );
                      await load(false);
                    }
                  },
                  "Preferences saved.",
                )
              }
            >
              <PreferenceFields preferences={preferences} showAiMemoryConsent={access.ai} managed={managed} />
              <Button>Save preferences</Button>
            </form>
            {managed ? (
              <Button
                className="settings-signout"
                variant="outline"
                onClick={() =>
                  run(async () => {
                    try {
                      await disablePush();
                    } finally {
                      await signOut();
                      window.location.reload();
                    }
                  }, "")
                }
              >
                Sign out
              </Button>
            ) : (
              <p className="settings-help">
                This workspace is stored in this browser. Account integrations
                are available in a connected workspace.
              </p>
            )}
          </>
        )}
        {section === "Connections" && account && (
          <>
            <section>
              <h3>AI provider</h3>
              {account.provider && (
                <p className="connection-state">
                  Connected ·{" "}
                  {providerNames[account.provider] || account.provider} ·{" "}
                  {account.model}
                </p>
              )}
              {access.ai ? (
                <form
                  className="editor"
                  onSubmit={(e) =>
                    submit(
                      e,
                      (f) => save({ action: "ai", ...Object.fromEntries(f) }),
                      "AI connection saved.",
                    )
                  }
                >
                  <p>
                    Ask Memento sends your question and relevant memories to the
                    model you choose.
                  </p>
                  <label>
                    Provider
                    <select
                      name="provider"
                      defaultValue={account.provider || "groq"}
                    >
                      {account.providers.map((p) => (
                        <option key={p} value={p}>
                          {providerNames[p] || p}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Model ID
                    <input
                      required
                      name="model"
                      maxLength={200}
                      defaultValue={account.model || ""}
                      placeholder="Model ID from your provider"
                    />
                  </label>
                  <label>
                    API key
                    <input
                      required
                      type="password"
                      autoComplete="off"
                      name="key"
                      maxLength={4096}
                    />
                  </label>
                  <Button>Save AI connection</Button>
                </form>
              ) : (
                <p>Your administrator has disabled AI access.</p>
              )}
              {account.provider && (
                <button
                  className="text-link"
                  onClick={() =>
                    run(
                      () => save({ action: "disconnectAi" }),
                      "AI provider disconnected.",
                    )
                  }
                >
                  Disconnect AI provider
                </button>
              )}
            </section>
            <section>
              <h3>Gmail updates</h3>
              {account.gmailAddress && (
                <p className="connection-state">
                  Connected · {account.gmailAddress}
                </p>
              )}
              {access.gmail ? (
                <>
                  <form
                    className="editor"
                    onSubmit={(e) =>
                      submit(
                        e,
                        (f) =>
                          save({ action: "gmail", ...Object.fromEntries(f) }),
                        "Gmail verified and connected.",
                      )
                    }
                  >
                    <p>
                      Enable Google 2-Step Verification and create an app
                      password. Updates go to the Gmail account you connect.
                    </p>
                    <label>
                      Gmail address
                      <input
                        required
                        name="address"
                        type="email"
                        defaultValue={account.gmailAddress || ""}
                      />
                    </label>
                    <label>
                      Google app password
                      <input
                        required
                        name="password"
                        type="password"
                        autoComplete="off"
                        placeholder="16-character app password"
                      />
                    </label>
                    <Button>
                      {account.gmailAddress
                        ? "Update connection"
                        : "Connect Gmail"}
                    </Button>
                  </form>
                  {account.gmailAddress && (
                    <form
                      className="editor delivery-options"
                      onSubmit={(e) =>
                        submit(
                          e,
                          (f) =>
                            save({
                              action: "emailOptions",
                              activity: f.has("activity"),
                              due: f.has("due"),
                            }),
                          "Email preferences saved.",
                        )
                      }
                    >
                      <label className="check-option">
                        <input
                          name="activity"
                          type="checkbox"
                          defaultChecked={account.emailActivity}
                        />{" "}
                        Memory and task changes
                      </label>
                      <label className="check-option">
                        <input
                          name="due"
                          type="checkbox"
                          defaultChecked={account.emailDue}
                        />{" "}
                        Due reminders
                      </label>
                      <Button variant="outline">Save email preferences</Button>
                    </form>
                  )}
                </>
              ) : (
                <p>Your administrator has disabled Gmail access.</p>
              )}
              {account.gmailAddress && (
                <button
                  className="text-link"
                  onClick={() =>
                    run(
                      () => save({ action: "disconnectGmail" }),
                      "Gmail disconnected.",
                    )
                  }
                >
                  Disconnect Gmail
                </button>
              )}
            </section>
          </>
        )}
        {section === "Mobile" && (
          <>
            <section>
              <h3>Install Memento</h3>
              {window.matchMedia("(display-mode: standalone)").matches ? (
                <p>Memento is running as an installed app.</p>
              ) : install ? (
                <Button onClick={() => run(install, "")}>Install app</Button>
              ) : (
                <p>
                  Choose Install app or Add to Home Screen in your browser menu.
                  On iPhone, open Safari and use Share → Add to Home Screen.
                </p>
              )}
            </section>
            <section>
              <h3>Reminder notifications</h3>
              {!managed ? (
                <p>
                  Background reminders require a connected account workspace.
                </p>
              ) : !access.push ? (
                <p>Your administrator has disabled push notifications.</p>
              ) : !pushSupported() ? (
                <p>
                  Open the installed app on a supported phone to enable
                  notifications.
                </p>
              ) : !account?.pushKey ? (
                <p>
                  Your administrator needs to configure the server push keys.
                </p>
              ) : (
                <>
                  <p>
                    {subscribed
                      ? "This device receives due reminders in its notification panel."
                      : "Receive due reminders on this device, even when Memento is closed."}
                  </p>
                  <Button
                    onClick={() =>
                      run(
                        async () => {
                          if (subscribed) await disablePush();
                          else await enablePush(account.pushKey!);
                          setSubscribed(!subscribed);
                        },
                        subscribed
                          ? "Notifications turned off."
                          : "Device connected for reminders.",
                      )
                    }
                  >
                    {subscribed
                      ? "Turn off notifications"
                      : "Enable notifications"}
                  </Button>
                  {subscribed && (
                    <Button variant="outline" onClick={() => run(testPush, "Test sent. Check this device’s notification panel.")}>
                      Send test notification
                    </Button>
                  )}
                </>
              )}
            </section>
          </>
        )}
      </fieldset>
      {status && (
        <p role="status" className="settings-status">
          {status}
        </p>
      )}
      {busy && <p role="status">Saving…</p>}
    </div>
  );
}
