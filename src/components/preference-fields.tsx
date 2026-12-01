import { collections } from "@/lib/memory";
import { preferencesSchema, type Preferences } from "@/lib/account";
export function readPreferences(data: FormData) {
  return preferencesSchema.parse({
    ...Object.fromEntries(data),
    compact: data.has("compact"),
    notificationDetails: data.has("notificationDetails"),
    snoozeMinutes: Number(data.get("snoozeMinutes")),
  });
}
export function PreferenceFields({
  preferences,
}: {
  preferences: Preferences;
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
