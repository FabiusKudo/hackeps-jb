// Simulates two students on a session through the real HTTP API (join → Parsons attempts), then
// prints what the teacher dashboard returns for them.
// Usage: node scripts/simulate-class.mjs [baseUrl] [sessionCode]
//   e.g. node scripts/simulate-class.mjs http://localhost:3000 DEMO42
//        node scripts/simulate-class.mjs https://<your-app>.vercel.app DEMO42
const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const session = process.argv[3] ?? "DEMO42";
const run = new Date().toISOString().slice(11, 19).replaceAll(":", "");
const EXERCISE = "ex-parsons-sum-evens";
const RIGHT = [0, 1, 2, 3, 4, 5];
const WRONG_A = [0, 2, 1, 3, 4, 5]; // total = 0 inside the loop
const WRONG_B = [0, 1, 2, 3, 5, 4]; // return inside the loop

async function post(path, body) {
  const res = await fetch(base + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`${path} ${res.status}: ${JSON.stringify(json)}`);
  return json;
}

async function student(name, answers) {
  const s = await post("/api/join", { sessionCode: session, name });
  const again = await post("/api/join", { sessionCode: session, name: name.toUpperCase() });
  if (again.id !== s.id) throw new Error(`rejoin as ${name.toUpperCase()} created a new row (${again.id} != ${s.id})`);
  console.log(`joined ${name} → ${s.id} (rejoin reused the row)`);
  for (const answer of answers) {
    const a = await post("/api/attempts", { exerciseId: EXERCISE, studentId: s.id, sessionCode: session, answer });
    console.log(`  attempt ${a.id}: correct=${a.correct}`);
  }
  return s;
}

const ana = await student(`Sim Right ${run}`, [WRONG_A, RIGHT]);
const bo = await student(`Sim Stuck ${run}`, [WRONG_A, WRONG_B]);

const res = await fetch(`${base}/api/dashboard?session=${encodeURIComponent(session)}`, { cache: "no-store" });
const dash = await res.json();
for (const s of [ana, bo]) {
  const card = dash.diagnoses.find((d) => d.studentId === s.id);
  if (!card) throw new Error(`dashboard is missing ${s.name}`);
  console.log(`dashboard: ${card.name} · ${card.status} · ${card.correct}/${card.attempts} correct · "${card.reason}"`);
}
console.log(`OK: ${dash.diagnoses.length} students on ${session} dashboard`);
