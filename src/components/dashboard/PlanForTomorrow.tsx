"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { DashboardOption } from "@/lib/types";

// Everything the teacher accepted (or edited), as a plain list they can copy out. Read-only: no AI text lands here unless accepted.
export function PlanForTomorrow({
  sessionCode,
  title,
  options,
  names,
}: {
  sessionCode: string;
  title?: string;
  options: DashboardOption[];
  names: Map<string, string>;
}) {
  const [copied, setCopied] = useState<"ok" | "fail" | null>(null);
  const accepted = options.filter((o) => o.status === "accepted");

  const text = [
    `Plan for next class · ${title ?? sessionCode}`,
    ...accepted.map((o, i) => {
      const who = o.targetStudentIds.map((id) => names.get(id) ?? id).join(", ");
      return `${i + 1}. ${o.title}${who ? ` (${who})` : ""}\n   ${o.body.replace(/\n/g, "\n   ")}`;
    }),
  ].join("\n\n");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied("ok");
    } catch {
      setCopied("fail");
    }
    setTimeout(() => setCopied(null), 2500);
  }

  return (
    <section aria-labelledby="plan-heading" className="space-y-3 rounded-xl border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="plan-heading" className="text-lg font-semibold">
            Plan for tomorrow
          </h2>
          <p className="text-sm text-muted-foreground">Only what you accepted or edited.</p>
        </div>
        <Button variant="outline" size="sm" disabled={accepted.length === 0} onClick={copy}>
          {copied === "ok" ? "Copied ✓" : copied === "fail" ? "Copy failed" : "Copy plan"}
        </Button>
      </div>
      {accepted.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing yet. Accept a suggestion above to add it here.</p>
      ) : (
        <ol className="list-decimal space-y-2 pl-5 text-sm">
          {accepted.map((o) => (
            <li key={o.id}>
              <span className="font-medium">{o.title}</span>
              {o.editedByTeacher && <span className="text-xs text-muted-foreground"> · edited</span>}
              <p className="whitespace-pre-line text-muted-foreground">{o.body}</p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
