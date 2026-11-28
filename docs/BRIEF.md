# Challenge brief — JetBrains "No code / Low code" (HackEPS 2026)

Source of truth for what the judges want. Summarized from the official statement and slides.

## The ask
Build an app, IntelliJ plugin, or ACP agent (via JetBrains Air) that helps teach computer science /
programming concepts WITHOUT students writing code from scratch, designed for a real classroom with
the teacher in the loop. Students may read, interpret or fix code in any form (code, blocks, schemes).

Core question: "How do I build a tool that makes the TEACHER a better teacher, not just the student
a better student?" Most AI EdTech is a 1:1 student chatbot "as if the teacher didn't exist" — avoid that.

## Requirements / objectives
- Designed for the teacher + students pair from the start, not the student alone.
- Classroom as the unit: what does the teacher see that they wouldn't without the tool? How does it
  change what they can do in class TOMORROW, not just what they know today?
- Teach, don't just solve — for BOTH sides: guide students toward the fix rather than supplying it;
  give teachers a read on their class that helps them decide, not a decision already made.
  Be able to explain how the design avoids doing the task for the student or the teacher.
- AI beyond single-shot RAG where it matters: multi-turn reasoning, diagnosing WHY a specific student
  is stuck, detecting error patterns repeating across students, memory/persistence across sessions.
- Any language/stack. Forms: ACP agent, web, desktop, mobile app, IDE plugin.
- "Solving one problem well beats half-solving five."

## Rules
- The provided OpenAI key is ONLY for models inside the product. Using it for coding assistance gets
  it blocked. Coding assistance = agents in JetBrains Air (Claude, Junie Lite, etc.).

## Judging criteria (priority order)
1. Implementation & proof of concept — runs and teaches a real CS concept end-to-end.
2. UX & interface — usable by a real student/teacher; clarity of feedback matters as much as correctness.
3. Innovation & creativity — originality of the pedagogy and of the AI's role in the loop (incl. the teacher's role).
4. Technical features — session memory, multi-step diagnosis of a student or of group patterns,
   code/block-based interaction, plugin/KInference integration.
5. Agentic development process — agents in Air did real work while humans reviewed and steered (not
   accepting everything). Extra credit: multi-agent workflows, different agents on different parts,
   comparing agents' results.
6. Presentation — clear demo; show how design choices serve teaching of both teachers and students.

## Inspiration from slides
Scratch (block-based learning). Starter options: Python FastAPI + LlamaIndex RAG server, IntelliJ plugin
template, Koog ACP agent (Kotlin). All optional.

## Prizes
1st 250 € · 2nd 200 € · 3rd 150 € — per team member.
