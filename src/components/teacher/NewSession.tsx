"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Exercise, ExerciseKind, Session } from "@/lib/types";
import { DraftCard } from "./DraftCard";
import { JoinScreen } from "./JoinScreen";

const KINDS: { value: ExerciseKind; label: string }[] = [
  { value: "parsons", label: "Parsons (reorder lines)" },
  { value: "find_bug", label: "Find the bug" },
  { value: "predict_output", label: "Predict the output" },
];

const input = "mt-1 block rounded-md border bg-background px-2 py-1";

function without<T>(rec: Record<string, T>, key: string): Record<string, T> {
  const copy = { ...rec };
  delete copy[key];
  return copy;
}

async function postJson(url: string, body: unknown): Promise<Response> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(String(res.status));
  return res;
}

export function NewSession({ library }: { library: Exercise[] }) {
  const [title, setTitle] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<{ key: string; exercise: Exercise }[]>([]);
  const [approved, setApproved] = useState<Record<string, Exercise>>({});
  const [concept, setConcept] = useState("");
  const [kind, setKind] = useState<ExerciseKind>("parsons");
  const [count, setCount] = useState<1 | 2 | 3>(2);
  const [baseId, setBaseId] = useState("");
  const [generating, setGenerating] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Session | null>(null);

  if (created) return <JoinScreen code={created.code} title={created.title} />;

  const approvedList = Object.values(approved);
  const total = picked.length + approvedList.length;

  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  async function generate() {
    setGenerating(true);
    setError(null);
    try {
      const res = await postJson("/api/generate", {
        concept: concept.trim(),
        kind,
        count,
        language: "python",
        ...(baseId ? { baseExerciseId: baseId } : {}),
      });
      const { exercises } = (await res.json()) as { exercises: Exercise[] };
      const stamp = Date.now();
      setDrafts((d) => [...d, ...exercises.map((exercise, i) => ({ key: `${stamp}-${i}`, exercise }))]);
    } catch {
      setError("Couldn't generate drafts. Try again, or pick exercises from the library.");
    } finally {
      setGenerating(false);
    }
  }

  async function create() {
    setCreating(true);
    setError(null);
    try {
      const session = (await (await postJson("/api/sessions", { title: title.trim(), exerciseIds: picked })).json()) as Session;
      for (const exercise of approvedList) {
        await postJson(`/api/sessions/${session.code}/exercises`, { exercise });
      }
      setCreated(session);
    } catch {
      setError("Couldn't create the session. Please try again.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-3xl space-y-8 px-4 py-8">
      <h1 className="text-2xl font-semibold">New class session</h1>

      <label className="block text-sm font-medium">
        Session title
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Python 1 · Loops & lists"
          className="mt-1 w-full rounded-md border bg-background px-3 py-2 font-normal"
        />
      </label>

      <section className="space-y-3" aria-labelledby="lib-h">
        <h2 id="lib-h" className="text-lg font-semibold">
          Exercises from the library
        </h2>
        <ul className="space-y-2">
          {library.map((e) => (
            <li key={e.id}>
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 has-[:checked]:border-primary has-[:checked]:bg-muted/50">
                <input type="checkbox" checked={picked.includes(e.id)} onChange={() => toggle(e.id)} className="mt-1" />
                <span>
                  <span className="font-medium">{e.title}</span>
                  <span className="block text-xs text-muted-foreground">
                    {e.kind.replace("_", " ")} · {e.concept}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3" aria-labelledby="gen-h">
        <div>
          <h2 id="gen-h" className="text-lg font-semibold">
            Generate variants
          </h2>
          <p className="text-sm text-muted-foreground">
            Nothing reaches your class automatically: you review, edit and approve each draft.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm">
            Concept
            <input value={concept} onChange={(e) => setConcept(e.target.value)} placeholder="e.g. loops" className={`${input} w-40`} />
          </label>
          <label className="text-sm">
            Type
            <select value={kind} onChange={(e) => setKind(e.target.value as ExerciseKind)} className={input}>
              {KINDS.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            How many
            <select value={count} onChange={(e) => setCount(Number(e.target.value) as 1 | 2 | 3)} className={input}>
              <option value={1}>1</option>
              <option value={2}>2</option>
              <option value={3}>3</option>
            </select>
          </label>
          <label className="text-sm">
            Based on (optional)
            <select value={baseId} onChange={(e) => setBaseId(e.target.value)} className={`${input} max-w-48`}>
              <option value="">Nothing</option>
              {library.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title}
                </option>
              ))}
            </select>
          </label>
          <Button disabled={generating || !concept.trim()} onClick={generate}>
            {generating ? "Generating…" : "Generate drafts"}
          </Button>
        </div>
        {drafts.length > 0 && (
          <ul className="space-y-3">
            {drafts.map((d) => (
              <DraftCard
                key={d.key}
                draft={d.exercise}
                approved={d.key in approved}
                onApprove={(e) => setApproved((a) => ({ ...a, [d.key]: e }))}
                onUnapprove={() => setApproved((a) => without(a, d.key))}
                onDiscard={() => {
                  setDrafts((x) => x.filter((y) => y.key !== d.key));
                  setApproved((a) => without(a, d.key));
                }}
              />
            ))}
          </ul>
        )}
      </section>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="sticky bottom-0 flex items-center justify-between gap-3 border-t bg-background/95 py-3">
        <p className="text-sm text-muted-foreground">
          {total} exercise{total === 1 ? "" : "s"} selected
        </p>
        <Button size="lg" disabled={creating || !title.trim() || total === 0} onClick={create}>
          {creating ? "Creating…" : "Create session"}
        </Button>
      </div>
    </main>
  );
}
