import { markdownBlocks, markdownInline } from "@/lib/markdown";
function Inline({ text }: { text: string }) { return <>{markdownInline(text).map((part, index) => part.type === "strong" ? <strong key={index}>{part.text}</strong> : part.type === "emphasis" ? <em key={index}>{part.text}</em> : part.type === "code" ? <code key={index}>{part.text}</code> : <span key={index}>{part.text}</span>)}</>; }
export function BasicMarkdown({ text }: { text: string }) {
  return <div className="basic-markdown">{markdownBlocks(text).map((block, index) => {
    if (block.type === "code") return <pre key={index} style={{ whiteSpace: "pre-wrap" }}><code>{block.text}</code></pre>;
    if (block.type === "list") return <ul key={index}>{block.items.map((item, i) => <li key={i}><Inline text={item} /></li>)}</ul>;
    if (block.type === "heading") return block.level === 1 ? <h4 key={index}><Inline text={block.text} /></h4> : block.level === 2 ? <h5 key={index}><Inline text={block.text} /></h5> : <h6 key={index}><Inline text={block.text} /></h6>;
    return <p key={index} style={{ whiteSpace: "pre-wrap" }}><Inline text={block.text} /></p>;
  })}</div>;
}
