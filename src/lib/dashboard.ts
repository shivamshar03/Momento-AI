/** Calendar dates are intentionally based on the viewer's device time zone. */
export function dashboardDay(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function dashboardGreeting(date: Date, workspaceName: string) {
  const hour = date.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const name = workspaceName.trim();
  return name && name !== "My workspace" ? `${greeting}, ${name}` : greeting;
}
export function dashboardTaskPreview<T>(items: T[], nextPage: number | null) {
  return { items: items.slice(0, 5), more: items.length > 5 || nextPage !== null };
}

/** Preview the existing most recently updated goal page without implying a total. */
export function dashboardGoalPreview<T>(items: T[], nextPage: number | null) {
  return { items: items.slice(0, 3), more: items.length > 3 || nextPage !== null };
}

/** Display recent habits without treating a partial page as a complete count. */
export function dashboardHabitPreview<T>(items: T[], nextPage: number | null) {
  return { items: items.slice(0, 3), more: items.length > 3 || nextPage !== null };
}
