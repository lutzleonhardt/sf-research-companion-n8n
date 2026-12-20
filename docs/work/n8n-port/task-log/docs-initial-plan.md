# docs-initial-plan — Spec and task plan for the n8n port

### Task

Wrote the spec for porting the Stay Forever Research Companion to n8n Cloud and
cut its milestones N1 and N2 into a seven-task plan.

### Status

DONE. The repository holds documents only; no code exists yet. Independent
review has not been performed.

### Root Cause

No defect. The predecessor runs as a private ioBroker adapter on a home server
(about 7,600 lines of TypeScript). The work started from the question of how
much of it maps onto n8n nodes when everything has to run on n8n Cloud, and
what has to stay code.

### Files Modified

- `docs/specs/sf-research-companion-n8n.md` (new) — goal, scope, verified
  facts, design of three workflows and two data tables, finding definition,
  evidence check, mapping from the predecessor, milestones N1–N4.
- `docs/work/n8n-port/plan.md` (new) — seven tasks for N1 and N2 with 32
  acceptance criteria and three cross-cutting items.

### Files Read (Context Only)

In the predecessor repository `../sf-research-companion`:

- `README.md`, `package.json`, `docs/specs/stay-forever-research-companion.md`
- `src/lib/pipeline.ts`, `src/lib/models.ts`, `src/lib/config.ts`
- `src/lib/transcript/process.ts`, `whisper.ts`, `audio.ts`
- `src/lib/analysis/analyze.ts`, `prompt.ts`, `validate.ts`, `client.ts`
- `src/adapter/notify.ts`, `objects.ts`
- `testdata/fixtures/README.md`, `m2/transcript.json`, `m3/*.segments.json`
- Archived run results under `data/` (metadata and counts only)

### Key Decisions

- **Published transcripts are the primary path.** The feed carries a JSON
  transcript for every recent episode, with timestamps and named speakers.
  Transcribing those again was rejected as unnecessary.
- **Transcription is Plan B, optional milestone N3.** A workflow without any
  transcription loses the audio part of the pattern and the asynchronous
  create–wait–poll integration, so Lutz asked to include it as Plan B. The
  predecessor's ffmpeg and chunked Whisper path cannot run on n8n Cloud (no
  shell), and episodes of 100 to 300 MB should not pass through a 640 MiB
  instance. A URL-based service fetches the audio itself. It serves archive
  episodes only, because current episodes all have a transcript.
- **One LLM call per episode.** The predecessor's 48,000-character windows with
  candidate and resolve passes worked around a context limit. Dropping them
  also drops the deduplication across windows.
- **The evidence check stays code.** No built-in node verifies a quote against
  its source. It is ported into a Code node.
- **Feed reading uses built-in nodes** (HTTP Request, XML, Split Out, Edit
  Fields, Sort, Limit) instead of a Code node, to keep code to the two pieces
  that carry logic. A Code node is the documented fallback if the XML node
  cannot handle the feed in memory.
- **State lives in n8n Data Tables**, and results are read there. ioBroker and
  any dashboard were dropped; they do not serve the purpose of the port.
- **The Radar starts each analysis without waiting.** A failing episode fails
  only its own execution. Inserting the episode row first is the overlap guard.
- **On-demand entry inside the analysis workflow** (manual trigger plus a node
  with hand-entered episode fields) instead of a second workflow that would
  duplicate the feed reading. It serves as build-time input, for re-analysis,
  and for archive episodes.
- **Findings are written in English; the quote stays verbatim.** Reviewers of
  the result table read English.
- **Model: OpenAI `gpt-6-astra`**, the predecessor's analysis model, with a key
  from the same account.
- **Versioning through JSON exports in this repository.** On the trial there is
  no API, built-in history covers five days, and Git-based source control is an
  Enterprise feature.
- **Code node bodies are files pasted unchanged.** A Code node on n8n Cloud
  cannot import or load files. An automated check compares each export with the
  repository so that the tested text is the text that runs.
- **Trial instead of a paid plan.** It has the same compute as Starter, and the
  missing API is not needed.
- **The plan covers N1 and N2 only.** N3 and N4 are planned after Task 7, when
  the unverified n8n behavior is known.
- **Fixtures are synthetic.** No real transcript text enters the repository or
  a task log.
- **Decisions in the plan beyond the spec:** map the feed fields before
  sorting, because the feed date is an RFC 2822 string that does not sort as
  text; write model and prompt version as fixed values and guard them with the
  export check; time labels as `h:mm:ss` from one hour on; setup notes in the
  repository because exports do not contain data tables or credentials; install
  dependencies from the public npm registry.
- Correction: user — the first task cut put all repository code into the first
  three tasks and all n8n nodes into later ones — the code would have been
  written against assumed n8n data shapes, and no early task ended with a
  visible result in n8n — no check: a planning judgment that a script cannot
  detect.

### Review Focus

- **Behavior claims:**
  - The spec assigns every element of the predecessor (milestones M1–M4) to an
    n8n construct and marks it kept, simplified, replaced, or dropped.
  - The plan has seven task blocks under `## Task N` headings; each is
    self-contained and carries acceptance criteria with stable IDs.
  - Every n8n behavior that was not confirmed in the documentation is labeled
    "Unverified" in the task that depends on it.
- **Plan deviations:** No plan (fix lane).
- **Assumptions / choices:**
  - Unverified n8n behavior the plan relies on: how the HTTP Request node
    delivers a top-level JSON array, where an export stores Code node code and
    pinned data, how a node passes on an item when its operation returns none,
    whether error workflows run for manual executions, how the XML node
    represents attributes, which workflows must be published.
  - Unverified outside n8n: whether the model's context holds the longest
    episode, and Pushover's message length limit.
  - The plan preamble has 34 lines, above the 30-line guideline; the verbatim
    flexibility clause takes 14 of them.
- **Scope notes:** The directory became its own Git repository with the branch
  `n8n-port`. Before that it was part of an enclosing repository without
  commits.
- **Read next:**
  - Spec section 7, the mapping: it is the claim the whole port is measured
    against.
  - Plan Task 1: the largest task; it sets the conventions for Code node
    bodies, the test runner, and the export check.
  - Plan Task 7, Key Discoveries: the first production run hits a 295-minute
    episode.

### Test Evidence

No code, so no test suite.

- Plan structure: `grep -n '^## Task [0-9]' docs/work/n8n-port/plan.md` lists
  seven headings (lines 35, 157, 259, 360, 451, 525, 602). The plan holds 32
  task criteria and 3 cross-cutting items.
- `casefile check`: no checks.
- Feed facts, measured on 2026-12-20 with a download and a throwaway script:
  504 items, 4,753,092 bytes, no pagination link, 504 unique GUIDs, no missing
  `pubDate`, no newest-first violation, 111 items with `podcast:transcript`
  (each in JSON and VTT), 393 without.
- Transcript facts, measured on the newest episode: 220,455 bytes, 1,367
  entries with the keys `speaker`, `start`, `end`, `text`, start times
  ascending.
- The downloads and the script were temporary probes outside the repository and
  are deleted.
- n8n and AssemblyAI facts were read from the documentation pages listed in the
  spec's references.
- Key locations: the referenced predecessor files exist
  (`src/lib/analysis/validate.ts`, `src/lib/analysis/prompt.ts`,
  `testdata/fixtures/m2/transcript.json`, five files under
  `testdata/fixtures/m3/`).

### Open Issues

- Unverified n8n behavior, listed under Review Focus (→ Tasks 1, 2, 4, 5, 6, 7;
  each task names its own points under Key Discoveries).

### Context for Next Task

- Start with `/start-task 1`. Its n8n part starts the 14-day trial.
- Lutz needs an OpenAI API key for Task 2 and a Pushover application token and
  user key for Task 5.
- Task 1 contains example values for one real episode. Real transcript text is
  handled inside n8n only.
- The branch `main` has no commit; the first commit lands on `n8n-port`.
- Nothing is installed yet. Dependencies come from the public npm registry.

### Git State

`git diff --stat`: no output (no commits, nothing tracked).

`git status --short`:

```
?? docs/
```

### Sessions

- claude-code f98f6b62-01f8-4258-b4f1-315d81f9f1a7 (2026-12-20) — transcript: ~/.claude/projects/-home-lutz-projects-sf-research-companion-n8n/f98f6b62-01f8-4258-b4f1-315d81f9f1a7.jsonl
