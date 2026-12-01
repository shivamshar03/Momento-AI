import {
  BookOpen,
  BriefcaseBusiness,
  Lightbulb,
  Leaf,
  Link2,
  FileText,
  Box,
  Bell,
  Paperclip,
  type LucideIcon,
} from "lucide-react";
import type { Collection, Kind } from "@/lib/memory";
export const folderIcons: Record<Collection, LucideIcon> = {
  Work: BriefcaseBusiness,
  Personal: Leaf,
  Ideas: Lightbulb,
  Learning: BookOpen,
};
export const kindIcons: Record<Kind, LucideIcon> = {
  Note: FileText,
  Link: Link2,
  Item: Box,
  File: Paperclip,
  Reminder: Bell,
};
export const color = (s: string) => s.toLowerCase();
export function Brand() {
  return (
    <div className="brand">
      <span className="logo-mark">
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <path d="M9 26V10l9 10 9-10v16" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="18" cy="25.5" r="2" fill="currentColor" />
        </svg>
      </span>
      <strong>Memento</strong>
      <span className="ai-label">AI</span>
    </div>
  );
}
export function FolderArt({ name }: { name: Collection }) {
  const Icon = folderIcons[name];
  return (
    <span className={"folder-art " + color(name)} aria-hidden="true">
      <i />
      <b />
      <em>
        <Icon size={18} strokeWidth={1.7} />
      </em>
    </span>
  );
}
export function MemoryIcon({ kind }: { kind: Kind }) {
  const Icon = kindIcons[kind];
  return (
    <span className={"memory-icon " + color(kind)}>
      <Icon size={18} strokeWidth={1.7} />
    </span>
  );
}
export function Tag({ name }: { name: Collection }) {
  return (
    <span className={"tag " + color(name)}>
      <i />
      {name}
    </span>
  );
}
export function dueLabel(iso: string | null, withTime = true) {
  if (!iso) return "";
  const d = new Date(iso),
    n = new Date(),
    tom = new Date();
  tom.setDate(tom.getDate() + 1);
  const date =
    d.toDateString() === n.toDateString()
      ? "Today"
      : d.toDateString() === tom.toDateString()
        ? "Tomorrow"
        : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return withTime
    ? date +
        " · " +
        d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
    : date;
}
export function age(iso: string) {
  const minutes = Math.max(
    0,
    Math.floor((Date.now() - new Date(iso).getTime()) / 60000),
  );
  if (minutes < 1) return "Just now";
  if (minutes < 60) return minutes + " min ago";
  if (minutes < 1440) return Math.floor(minutes / 60) + "h ago";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}
