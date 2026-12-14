"use client";
export function SemanticSearchChoice({ enabled = false, onChange }: { enabled?: boolean; onChange: (enabled: boolean) => void }) {
  return <label className="check-option search-semantic"><input type="checkbox" checked={enabled} onChange={(event) => onChange(event.target.checked)} /> Use semantic memory search (sends search text to the configured embedding service when available).</label>;
}
