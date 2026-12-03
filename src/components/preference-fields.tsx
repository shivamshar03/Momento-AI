import { collections } from "@/lib/memory";
import { preferencesSchema, type Preferences } from "@/lib/account";
export function readPreferences(data: FormData) {
  return preferencesSchema.parse({
    ...Object.fromEntries(data),
    compact: data.has("compact"),
    notificationDetails: data.has("notificationDetails"),
    aiMemoryEnabled: data.has("aiMemoryEnabled"),
    aiMemorySemanticEnabled: data.has("aiMemorySemanticEnabled"),
    aiToolsEnabled: data.has("aiToolsEnabled"),
    aiMemoryAutoSuggest: data.has("aiMemoryAutoSuggest"),
    peopleAiEnabled: data.has("peopleAiEnabled"),
    snoozeMinutes: Number(data.get("snoozeMinutes")),
  });
}
export function PreferenceFields({
  preferences,
  showAiMemoryConsent = true,
  managed = true,
}: {
  preferences: Preferences;
  showAiMemoryConsent?: boolean;
  managed?: boolean;
}) {
  return (
    <>
      {" "}
      <label>
        Workspace name
        <input
          name="name"
          defaultValue={preferences.name}
          placeholder="My workspace"
          maxLength={60}
        />
      </label>
      <label>
        Start page
        <select name="home" defaultValue={preferences.home}>
          {["Overview", "All memories", "Reminders", "Pinned"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      <label>
        Default collection
        <select name="collection" defaultValue={preferences.collection}>
          {collections.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      <label>
        Snooze duration (minutes)
        <input type="number" name="snoozeMinutes" min={1} max={1440} required defaultValue={preferences.snoozeMinutes} />
        <small>Choose 1 to 1,440 minutes. Applies to new notifications and in-app snooze.</small>
      </label>
      {showAiMemoryConsent && <label className="check-option">
        <input type="checkbox" name="peopleAiEnabled" defaultChecked={preferences.peopleAiEnabled} />
        {managed ? "Allow individually approved people names, relationships, birthdays and notes to be sent to your AI provider when relevant. Email and phone fields are excluded; notes may contain sensitive information." : "Allow the local assistant to search individually approved people. No contact information is sent to a provider."}
      </label>}
      {showAiMemoryConsent && managed && <label className="check-option">
        <input type="checkbox" name="aiMemoryAutoSuggest" defaultChecked={preferences.aiMemoryAutoSuggest} />
        Automatically request an unsaved AI-memory suggestion after each managed conversation turn. This sends the exchange to your AI provider and may incur additional costs; saving still requires your review.
      </label>}
      {showAiMemoryConsent && managed && <label className="check-option">
        <input type="checkbox" name="aiToolsEnabled" defaultChecked={preferences.aiToolsEnabled} />
        Allow AI search, due-reminder tools and unsaved create, update and deletion suggestions. Returned records may be sent to your provider; changes or deletion require your explicit review and confirmation.
      </label>}
      {showAiMemoryConsent && managed && <label className="check-option">
        <input type="checkbox" name="aiMemorySemanticEnabled" defaultChecked={preferences.aiMemorySemanticEnabled} />
        Allow semantic AI-memory search: approved AI memories and questions may be sent to the administrator-configured embedding service. This can make up to 11 additional embedding requests per question and falls back to keyword matching if the service is unavailable.
      </label>}
      {showAiMemoryConsent && <label className="check-option">
        <input type="checkbox" name="aiMemoryEnabled" defaultChecked={preferences.aiMemoryEnabled} />
        {managed ? "Allow explicitly approved AI memories in provider requests" : "Allow the local assistant to search individually approved AI memories"}
      </label>}
      <label className="check-option">
        <input type="checkbox" name="notificationDetails" defaultChecked={preferences.notificationDetails} />
        Show reminder titles in device notifications
      </label>
      <label className="check-option">
        <input
          type="checkbox"
          name="compact"
          defaultChecked={preferences.compact}
        />{" "}
        Compact memory and reminder lists
      </label>
    </>
  );
}
