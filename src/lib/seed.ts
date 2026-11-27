import { type Memory, type Kind, type Collection } from "./memory";

export function starterMemories(now = new Date()): Memory[] {
  const samples: [string, Kind, Collection, string, string?][] = [
    [
      "Website redesign notes",
      "Note",
      "Work",
      "Keep the navigation simple and give the new homepage a clearer visual hierarchy.",
    ],
    [
      "The Creative Independent",
      "Link",
      "Ideas",
      "Interviews and practical guides for creative people.",
      "https://thecreativeindependent.com",
    ],
    [
      "Where I keep my passport",
      "Item",
      "Personal",
      "In the blue folder, top drawer of the desk in my bedroom.",
    ],
    [
      "Typography field notes",
      "Note",
      "Learning",
      "Use a type scale, keep line lengths comfortable, and check spacing at small sizes.",
    ],
    [
      "Product sync takeaways",
      "Note",
      "Work",
      "Share an early prototype with the team before the next product sync.",
    ],
    [
      "Weekend reading list",
      "Note",
      "Personal",
      "A Field Guide to Getting Lost, The Creative Act, and The Art of Noticing.",
    ],
    [
      "Interaction inspiration",
      "Link",
      "Ideas",
      "A collection of interface patterns to revisit.",
      "https://www.are.na",
    ],
    [
      "Design systems handbook",
      "Link",
      "Learning",
      "Reference for building reusable interface components.",
      "https://www.designbetter.co",
    ],
    [
      "Quarterly planning",
      "Note",
      "Work",
      "Reserve time for customer feedback and update the project timeline.",
    ],
    [
      "Spare house keys",
      "Item",
      "Personal",
      "In the ceramic bowl on the entryway shelf.",
    ],
    [
      "A photo walk series",
      "Note",
      "Ideas",
      "Photograph the same corner of the neighborhood in each season.",
    ],
    [
      "Accessibility reading",
      "Link",
      "Learning",
      "Reference for accessible web design patterns.",
      "https://www.w3.org/WAI/",
    ],
  ];
  const base = (
    title: string,
    kind: Kind,
    collection: Collection,
    content: string,
    index: number,
  ): Memory => {
    const date = new Date(
      now.getTime() - (index * 127 + 18) * 60000,
    ).toISOString();
    return {
      id: "00000000-0000-4000-8000-" + String(index + 1).padStart(12, "0"),
      title,
      kind,
      collection,
      content,
      url: "",
      due: null,
      done: false,
      pinned: false,
      filename: null,
      created: date,
      updated: date,
    };
  };
  const entries = samples.map(([title, kind, col, body, url], i) => ({
    ...base(title, kind, col, body, i),
    url: url || "",
    pinned: i === 0 || i === 2,
  }));
  const reminders: [string, Collection, number, number][] = [
    ["Review design feedback", "Work", 0, 16],
    ["Renew library membership", "Personal", 1, 10],
    ["Read saved articles", "Learning", 2, 18],
  ];
  return [
    ...entries,
    ...reminders.map(([title, col, offset, hour], i) => {
      const due = new Date(now);
      due.setDate(due.getDate() + offset);
      due.setHours(hour, 0, 0, 0);
      return {
        ...base(title, "Reminder", col, "", i + samples.length),
        due: due.toISOString(),
      };
    }),
  ];
}
