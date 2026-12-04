/** A deliberately small Markdown subset; all input remains text, never raw HTML. */
export type MarkdownBlock = { type: "heading"; level: number; text: string } | { type: "paragraph"; text: string } | { type: "code"; text: string } | { type: "list"; items: string[] };
export type MarkdownInline = { type: "text" | "strong" | "emphasis" | "code"; text: string };
export function markdownBlocks(input: string): MarkdownBlock[] {
  const lines = input.replace(/\r\n?/g, "\n").split("\n"), result: MarkdownBlock[] = []; let paragraph: string[] = [], list: string[] = [], code: string[] | null = null;
  const flush = () => { if (paragraph.length) { result.push({ type: "paragraph", text: paragraph.join("\n") }); paragraph = []; } if (list.length) { result.push({ type: "list", items: list }); list = []; } };
  for (const line of lines) {
    if (/^\s*```/.test(line)) { if (code) { result.push({ type: "code", text: code.join("\n") }); code = null; } else { flush(); code = []; } continue; }
    if (code) { code.push(line); continue; }
    if (!line.trim()) { flush(); continue; }
    const heading = /^(#{1,3})\s+(.+)$/.exec(line), item = /^\s*[-*]\s+(.+)$/.exec(line);
    if (heading) { flush(); result.push({ type: "heading", level: heading[1].length, text: heading[2] }); }
    else if (item) { if (paragraph.length) flush(); list.push(item[1]); }
    else { if (list.length) flush(); paragraph.push(line); }
  }
  if (code) result.push({ type: "code", text: code.join("\n") }); flush(); return result;
}
export function markdownInline(input: string): MarkdownInline[] {
  const result: MarkdownInline[] = [], pattern = /\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|`([^`\n]+)`/g; let match: RegExpExecArray | null, offset = 0;
  while ((match = pattern.exec(input))) { if (match.index > offset) result.push({ type: "text", text: input.slice(offset, match.index) }); result.push({ type: match[1] ? "strong" : match[2] ? "emphasis" : "code", text: match[1] || match[2] || match[3] }); offset = pattern.lastIndex; }
  if (offset < input.length) result.push({ type: "text", text: input.slice(offset) }); return result;
}
