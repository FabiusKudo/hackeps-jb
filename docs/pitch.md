# Pitch: 5 minutes, mapped to the judging criteria

Live parts follow [`demo-checklist.md`](demo-checklist.md) (step numbers in brackets).

| Time | Criterion | What we say / show |
|---|---|---|
| 0:00–0:30 | Hook | "Most AI EdTech is a 1:1 chatbot that does the homework, as if the teacher didn't exist. We built the opposite: students read and fix code instead of writing it, and the teacher gets a read on the whole class." |
| 0:30–1:45 | **1 · Runs end-to-end, teaches a real concept** | Live: Marta joins on a phone, misreads `range(1, len + 1)`, gets 3 hints and finds the bug herself. Her attempt shows up on the projector within 5 s [3–7]. Concepts: loop bounds, `=` vs `==`, list references. |
| 1:45–2:30 | **2 · UX for real students and teachers** | Phone: big tap targets, three exercise types, feedback that says *what kind* of mistake without the answer, Spanish/Catalan/English. Laptop: red/green/blue cards, "9 need support" visible in one second, drawer with evidence [2]. |
| 2:30–3:30 | **3 · Pedagogy and the AI's role** | Never doing the task for either side. Student: Socratic hints (levels 1→3), a server-side guard that rejects leaking hints, "explain why" after a correct answer. Teacher: options with rationale, *accept / edit / dismiss*, drafts that must be approved [10–11]. "The AI proposes. The teacher decides." |
| 3:30–4:15 | **4 · Technical depth beyond single-shot** | The loop in the README diagram: grade → classify (fixed taxonomy) → re-diagnose only students with new attempts, feeding back their previous diagnosis → cluster across students → options shaped by past teacher decisions (dismissed ideas don't come back) [9–10]. Memory in Postgres. The dashboard never calls the model (cache + throttle), so it scales to a full class. |
| 4:15–4:45 | **5 · Agentic process in JetBrains Air** | Five parallel agent streams with frozen contracts and file ownership. Humans reviewed every diff. PROCESS.md lists what we rejected and redirected (e.g. a 6-cluster output merged to 3 actionable ones, hints leaking line numbers) and a Claude vs Junie comparison on the same task. |
| 4:45–5:00 | **6 · Close** | Back to the dashboard: "Tomorrow's plan: a 2-minute `=` vs `==` warm-up, which I edited and accepted, and Jordi gets a 3-item trace. Evidence from the AI, decisions from me." |

## Likely questions
- *What if the model is down?* Rule-based classification and fixed safe hints. The dashboard reads the cache only.
- *How do you stop the AI giving away the answer?* The rule is in every student prompt, and the server validates every hint against the solution (corrected line / expected output) and regenerates it. See `pnpm eval:hints` (stream 3).
- *Privacy?* First names only, per-session codes, server-only keys. Projector mode can hide names.
- *Why these exercise types?* Parsons, find-the-bug and predict-the-output are established "read before write" formats. They make the misconception visible in a single answer, which is what makes clustering possible.
