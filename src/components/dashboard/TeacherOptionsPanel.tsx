"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { OptionDecision } from "@/lib/db";
import type { DashboardOption, DashboardOptionKind } from "@/lib/types";
import { cn } from "@/lib/utils";
import { humanize } from "./format";

const KIND_LABEL: Record<DashboardOptionKind, string> = {
  reexplain: "Re-explain",
  small_group: "Small group",
  assign_exercise: "Assign exercise",
  extension: "Extension",
};

type Decide = (optionId: string, decision: OptionDecision) => Promise<void>;

export function TeacherOptionsPanel({
  options,
  names,
  onDecide,
}: {
  options: DashboardOption[];
  names: Map<string, string>;
  onDecide: Decide;
}) {
  const proposed = options.filter((o) => o.status === "proposed");
  const decided = options.filter((o) => o.status !== "proposed");

  return (
    <section aria-labelledby="options-heading" className="space-y-3">
      <div>
        <h2 id="options-heading" className="text-lg font-semibold">
          Suggested next steps
        </h2>
        <p className="text-sm text-muted-foreground">
          AI suggestions. Nothing happens until you accept one.
        </p>
      </div>

      {proposed.length === 0 && (
        <p className="text-sm text-muted-foreground">No open suggestions.</p>
      )}
      <ul className="space-y-3">
        {proposed.map((o) => (
          <li key={o.id}>
            <OptionCard option={o} names={names} onDecide={onDecide} />
          </li>
        ))}
      </ul>

      {decided.length > 0 && (
        <>
          <h3 className="pt-2 text-sm font-medium text-muted-foreground">Decided</h3>
          <ul className="space-y-2">
            {decided.map((o) => (
              <li key={o.id}>
                <OptionCard option={o} names={names} onDecide={onDecide} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function OptionCard({
  option,
  names,
  onDecide,
}: {
  option: DashboardOption;
  names: Map<string, string>;
  onDecide: Decide;
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(option.title);
  const [body, setBody] = useState(option.body);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(decision: OptionDecision) {
    setPending(true);
    setError(null);
    try {
      await onDecide(option.id, decision);
      setEditing(false);
    } catch {
      setError("Couldn't save. Try again.");
    } finally {
      setPending(false);
    }
  }

  function startEdit() {
    setTitle(option.title);
    setBody(option.body);
    setEditing(true);
  }

  const targets = option.targetStudentIds.map((id) => names.get(id) ?? id).join(", ");

  if (option.status !== "proposed") {
    const accepted = option.status === "accepted";
    return (
      <div
        className={cn(
          "flex items-start justify-between gap-3 rounded-lg border p-3 text-sm",
          accepted ? "border-emerald-300 bg-emerald-50" : "bg-muted/40 text-muted-foreground",
        )}
      >
        <div className="min-w-0">
          <p className={cn("font-medium", !accepted && "line-through")}>{option.title}</p>
          <p className="text-xs">
            {accepted ? "Accepted" : "Dismissed"}
            {option.editedByTeacher && " · edited by you"}
            {targets && ` · ${targets}`}
          </p>
        </div>
        <Button
          variant="ghost"
          size="xs"
          disabled={pending}
          onClick={() => run({ action: "reset" })}
        >
          Undo
        </Button>
      </div>
    );
  }

  const titleId = `${option.id}-title`;
  const bodyId = `${option.id}-body`;
  const canSave = title.trim().length > 0 && body.trim().length > 0;

  return (
    <article className="rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-muted px-2 py-0.5 font-medium">{KIND_LABEL[option.kind]}</span>
        {option.misconception && (
          <span className="text-muted-foreground">{humanize(option.misconception)}</span>
        )}
      </div>

      {editing ? (
        <div className="mt-3 space-y-2">
          <label htmlFor={titleId} className="sr-only">
            Title
          </label>
          <input
            id={titleId}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-md border bg-background px-2.5 py-1.5 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          />
          <label htmlFor={bodyId} className="sr-only">
            Details
          </label>
          <textarea
            id={bodyId}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={4}
            className="w-full rounded-md border bg-background px-2.5 py-1.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </div>
      ) : (
        <>
          <h3 className="mt-2 font-medium">{option.title}</h3>
          <p className="mt-1 text-sm whitespace-pre-line text-muted-foreground">{option.body}</p>
        </>
      )}

      {targets && <p className="mt-2 text-xs text-muted-foreground">For: {targets}</p>}

      <div className="mt-3 flex flex-wrap gap-2">
        {editing ? (
          <>
            <Button
              size="sm"
              disabled={pending || !canSave}
              onClick={() => run({ action: "accept", title: title.trim(), body: body.trim() })}
            >
              Save &amp; accept
            </Button>
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </>
        ) : (
          <>
            <Button size="sm" disabled={pending} onClick={() => run({ action: "accept" })}>
              Accept
            </Button>
            <Button size="sm" variant="outline" disabled={pending} onClick={startEdit}>
              Edit
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() => run({ action: "dismiss" })}
            >
              Dismiss
            </Button>
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-xs text-destructive">
          {error}
        </p>
      )}
    </article>
  );
}
