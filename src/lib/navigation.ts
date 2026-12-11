/** Groups only destinations that exist in the workspace. */
export const navigationGroups = [
  { label: "Workspace", items: ["Overview", "All memories", "Pinned", "Ask Memento", "AI memories"] },
  { label: "Personal management", items: ["People", "Locations", "Finance", "Subscriptions"] },
  { label: "Productivity", items: ["Tasks", "Reminders", "Goals", "Habits", "Journal"] },
  { label: "Explore", items: ["Timeline", "Connections"] },
] as const;

export function visibleNavigation<T>(items: readonly (readonly [string, T])[], group: readonly string[], aiEnabled: boolean) {
  return items.filter(([label]) => group.includes(label) && (aiEnabled || (label !== "Ask Memento" && label !== "AI memories")));
}
