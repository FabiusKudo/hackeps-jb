"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Exercise } from "@/lib/types";

// One AI-generated draft. The teacher can edit every field before approving; nothing is saved until then.
export function DraftCard({
  draft,
  approved,
  onApprove,
  onUnapprove,
  onDiscard,
}: {
  draft: Exercise;
  approved: boolean;
  onApprove: (e: Exercise) => void;
  onUnapprove: () => void;
  onDiscard: () => void;
}) {
  const [title, setTitle] = useState(draft.title);
  const [code, setCode] = useState(draft.lines.join("\n"));
  const [bugLine, setBugLine] = useState(String((draft.bugLine ?? 0) + 1));
  const [expected, setExpected] = useState(draft.expectedOutput ?? "");

  const lines = code.split("\n").filter((l) => l.trim() !== "");
  const bugNum = Number(bugLine);
  let error: string | null = null;
  if (!title.trim()) error = "Title is required";
  else if (lines.length === 0) error = "Add at least one line of code";
  else if (draft.kind === "find_bug" && !(Number.isInteger(bugNum) && bugNum >= 1 && bugNum <= lines.length))
    error = `Bug line must be between 1 and ${lines.length}`;
  else if (draft.kind === "predict_output" && !expected.trim()) error = "Expected output is required";

  const approve = () =>
    onApprove({
      ...draft,
      title: title.trim(),
      lines,
      bugLine: draft.kind === "find_bug" ? bugNum - 1 : undefined,
      expectedOutput: draft.kind === "predict_output" ? expected : undefined,
    });

  const field = "mt-1 w-full rounded-md border bg-background px-2 py-1 disabled:opacity-60";

  return (
    <li className="space-y-3 rounded-xl border p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs">
          Draft · {draft.kind.replace("_", " ")} · {draft.concept}
        </span>
        {approved && <span className="text-xs font-medium text-emerald-700">Approved ✓</span>}
      </div>
      <label className="block text-sm">
        Title
        <input value={title} disabled={approved} onChange={(e) => setTitle(e.target.value)} className={field} />
      </label>
      <label className="block text-sm">
        {draft.kind === "parsons" ? "Lines in the correct order (one per line)" : "Code"}
        <textarea
          value={code}
          disabled={approved}
          onChange={(e) => setCode(e.target.value)}
          rows={Math.min(10, lines.length + 2)}
          className={`${field} font-mono text-sm`}
        />
      </label>
      {draft.kind === "find_bug" && (
        <label className="block text-sm">
          Buggy line number (1-based)
          <input
            value={bugLine}
            disabled={approved}
            onChange={(e) => setBugLine(e.target.value)}
            inputMode="numeric"
            className={`${field} w-24`}
          />
        </label>
      )}
      {draft.kind === "predict_output" && (
        <label className="block text-sm">
          Expected output
          <textarea
            value={expected}
            disabled={approved}
            onChange={(e) => setExpected(e.target.value)}
            rows={2}
            className={`${field} font-mono text-sm`}
          />
        </label>
      )}
      {error && !approved && <p className="text-xs text-destructive">{error}</p>}
      <div className="flex gap-2">
        {approved ? (
          <Button variant="outline" size="sm" onClick={onUnapprove}>
            Edit again
          </Button>
        ) : (
          <Button size="sm" disabled={error !== null} onClick={approve}>
            Approve for this session
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={onDiscard}>
          Discard
        </Button>
      </div>
    </li>
  );
}
