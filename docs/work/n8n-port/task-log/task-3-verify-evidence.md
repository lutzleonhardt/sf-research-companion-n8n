# Task 3 — Verify the evidence of extracted findings

### Task

Added the Code node `Verify Evidence` to `SF Analyze Episode`: it keeps only
findings whose quote occurs in the transcript segments they cite, derives ID,
time and speaker from those segments, and the export check now reports a Code
node that reads a node the workflow does not contain.

### Status

DONE. Independent review has not been performed. All seven acceptance criteria
are covered; T3-AC-07 by a manual execution in n8n, as the plan provides.

### Runtime model

One run of the workflow from the point of view of `Verify Evidence`, the first
node that reads other nodes by name, and what the export check adds. The paste
loop in the Task 2 log still holds; `Verify Evidence` is one more entry in
`tools/node-contents.ts`.

```mermaid
sequenceDiagram
    participant H as Has Transcript
    participant P as Prepare Transcript
    participant E as Extract Findings
    participant R as n8n code runner
    participant V as Verify Evidence
    participant C as export check (npm test)

    H->>P: the episode, via Fetch Transcript
    P->>E: { segments, promptText }
    E->>V: $input: { output: { findings } }
    R->>R: reads the $('…') calls from the code text of Verify Evidence
    R->>V: the output of the nodes named there
    V->>P: $('Prepare Transcript').first().json.segments
    V->>H: $('Has Transcript').first().json: guid, title
    V-->>V: one item { guid, episodeTitle, findings, keptCount, droppedCount }
    C->>C: every name in a $('…') call of an exported Code node is a node of that export
```

### Files Modified

- `nodes/verify-evidence.ts` (new) — the Code node's module: field rules,
  normalization, quote check, derived fields, result item.
- `nodes/prepare-transcript.ts` (modified) — exports the types `Segment` and
  `PreparedTranscript`; the compiled code is unchanged.
- `tools/node-code.ts` (modified) — the generated code drops every `export`
  and ends with `return runNode($input, $);`.
- `tools/node-contents.ts` (modified) — entry for `Verify Evidence`.
- `prompts/extract-findings.user.md` (modified) — the title comes from
  `Has Transcript` instead of `Manual Episode`.
- `test/verify-evidence.test.ts` (new) — 36 tests for the node.
- `test/support/valid-finding.ts` (new) — one synthetic finding that ties the
  node's finding type to the output schema.
- `test/findings-schema.test.ts` (modified) — uses the shared finding and
  compares the field names of schema and type.
- `test/support/run-node-code.ts` (modified) — the wrapper function takes `$`
  as a second parameter.
- `test/support/workflow-export-check.ts` (modified) — reports node
  references of Code nodes that the export does not resolve.
- `test/workflow-exports.test.ts` (modified) — cases for the reference check;
  the clean export holds `Verify Evidence` and `Has Transcript`.
- `workflows/sf-analyze-episode.json` (modified) — exported by Lutz, now with
  `Verify Evidence`, the regenerated code of `Prepare Transcript` and the
  changed user message.
- `docs/n8n-setup.md` (modified) — rules for `$`, node references and further
  exports of a node module; the new case of the export check.
- `docs/improvements.md` (modified) — three entries from this task.

### Files Read (Context Only)

- `docs/work/n8n-port/plan.md` — preamble and Task 3 block; single lines of
  the Task 1 block, found by a search for the settings of a Code node.
- `docs/work/n8n-port/task-log/task-2-extract-findings.md`, and parts of
  `task-1-prepare-transcript.md`.
- `docs/specs/sf-research-companion-n8n.md` — single lines found by a search
  for the node's name and output fields; the task block governed.
- `../sf-research-companion/src/lib/analysis/validate.ts`, the function
  `formatPlayerTime` in `findings.ts`, and
  `testdata/fixtures/m3/*.segments.json`.
- The repository's tools, tests, schema, prompts, setup notes and the export.
- `@n8n/task-runner` 3.6.6, unpacked in a scratch directory and read only:
  `built-ins-parser.js`, `built-ins-parser-state.js`, and the lines of
  `js-task-runner.js` that call the parser and wrap the code.

### Key Decisions

- **`$` is a parameter named `$`, and each node name is a string literal in
  the call.** n8n's code runner parses the code text for `$('…')` calls and
  requests only the data of the nodes named there (read in the package source,
  see above). A parameter under another name would pass every test and get no
  data in n8n. The tests cannot show this; the manual run did.
- **The generated code ends with `return runNode($input, $);` for every
  node.** One fixed line instead of a generator that reads each function's
  parameter list from the compiled code. Consequence: the generated code of
  `Prepare Transcript` changed in its last line and was pasted again.
- **The generator drops every `export`, not only `export default`.** The
  module exports `ALLOWED_KINDS` and `ALLOWED_CATEGORIES`, and the test for
  T3-AC-05 compares them with the schema's enums. Rejected: a test through
  behavior only, which cannot show that the check allows no more than the
  schema.
- **`NodeLookup` has one call signature per node name.** The module says in
  one place which nodes it reads and what each returns, and a mistyped name
  is a type error. The price is one type assertion in the test stub.
  Rejected: `json: unknown` with two assertions in the node.
- **`$` is stubbed as a plain function passed as an argument.** No global is
  replaced; the same stub goes into the direct call and into the generated
  code.
- **One shared finding ties the finding type to the schema.**
  `test/support/valid-finding.ts` is typed `Required<WellFormedFinding>`, so
  the literal names every field of the type and no other. The schema tests
  validate it with Ajv and compare its keys with the schema's `properties`
  and `required`; the node test shows that the node keeps it. Rejected:
  deriving the type from the schema, which needs a type library; one Ajv
  assertion in the node test, which leaves the literal in two places. Limit:
  field names are tied exactly, field types through one value per field.
- **An empty speaker is `''`.** The plan says "empty"; segments use `null`.
- **No separate normalization step for typographic quotes.** The rule that
  turns every other character into a space already covers them, so the
  reference's step changes nothing. A test covers the case.
- **Segment indices are not coerced.** The reference accepted `"3"` through
  `Number()`; the plan asks for integers.
- **An entry that is not an object is dropped and counted; a missing findings
  list is an error.** Reporting zero findings would hide a broken hand-over.
- **A text field that holds only whitespace counts as empty.**
- **Stored fields are the model's, unchanged.** The reference trimmed them
  and removed duplicates across overlapping transcript windows; the plan
  lists neither, and the port makes one model call per episode.
- **The reference check reads names with a pattern for `$('…')` and reports
  any other `$(` call.** A name in a variable or in double quotes would
  otherwise go unchecked without notice. It reads Code nodes only, as planned.
- **The user message reads the title from `Has Transcript`.** Approved in the
  briefing: both readers of the episode use the node that this task's plan
  block names as independent of how the run was started. This supersedes the
  Task 2 decision "The title comes from `$('Manual Episode').first()`".
- **The segments of the node test stand in the test file.** A quote and the
  segment text it must occur in are read side by side.
- **Compiled modules stay in `build/nodes/`.** Lutz once pasted
  `build/nodes/verify-evidence.js` instead of the file of the same name in
  `build/paste/`. Moving the compiled modules to another directory was
  proposed and declined by Lutz.
- Correction: user — the node module introduced the type `ExtractedFinding`
  next to the schema of Task 2, with only the enum values tied by a test — a
  renamed schema field would have made the node drop every finding while all
  tests stayed green — one shared finding ties type and schema, see above —
  no check: a script cannot tell that a type restates a schema; this pair is
  guarded by the compiler and by `test/findings-schema.test.ts`.

### Review Focus

- **Behavior claims:**
  - `Verify Evidence` returns exactly one item. A finding stays only when its
    fields pass the rules and its normalized quote, at least 8 characters
    long, is part of the normalized text of the segments it cites. ID, start
    time, time label and speaker of a kept finding come from the segments.
  - `npm test` fails when an exported Code node reads a node by name that the
    export does not contain, or calls `$` in a form the check cannot read.
  - A field that is added, removed, renamed or retyped in the schema or in
    the finding type fails the type check or the schema tests.
- **Plan deviations:**
  - Normalization rule "typographic quotes to `"`" → no step of its own; the
    result is the same.
  - "Tests execute the file text with stubbed n8n globals" → the tests call
    the module's function with stubs as arguments, and one test executes the
    generated text, as for `Prepare Transcript`.
  - Reference check for names that do not exist → it also reports a `$` call
    it cannot read.
  - Not in the plan: the title source of the user message; the generator
    change and the second paste of `Prepare Transcript`; the shared finding
    and the field-name test; dropping entries that are not objects; the error
    for a missing list.
  - Key Locations incomplete → added `tools/node-contents.ts`,
    `tools/node-code.ts`, `test/support/run-node-code.ts`,
    `test/support/workflow-export-check.ts`, `test/support/valid-finding.ts`,
    `test/findings-schema.test.ts`, `nodes/prepare-transcript.ts`,
    `prompts/extract-findings.user.md`, `docs/n8n-setup.md`. `testdata/` is
    named and got no new file.
  - n8n: "execute with the pinned extraction output" → the first run called
    the model again; the second used the edited output. "Add one finding
    whose quote does not occur" → a copy of the last finding with one word of
    its quote replaced.
  - Size: 10 files in the briefing, 11 with the title source; 13 in the end,
    plus the improvements register and this log.
- **Assumptions / choices:**
  - That n8n decides from the code text which nodes' data a Code node gets is
    read from `@n8n/task-runner` 3.6.6. The version of the Cloud instance was
    not compared; the run showed that the literal calls get their data.
  - A time label cuts off fractions of a second. Findings that start in the
    same segment keep the model's order.
  - That `Extract Findings` ran again without a pin is concluded from
    different question texts in two screenshots, not from an execution log.
- **Scope notes:**
  - Artifacts of Task 1 and Task 2 changed: the generator, the pasted code of
    `Prepare Transcript` in its last line, the user message, the schema test.
  - The plan was not edited.
- **Read next:**
  - `nodes/verify-evidence.ts`, `isWellFormed`, `quoteOccursInCitedSegments`
    and `speakerOfQuote` — the rules that decide what is stored.
  - `test/support/workflow-export-check.ts`, `unresolvedNodeReferences` —
    what the pattern reads and what it reports instead of skipping.
  - `test/support/valid-finding.ts` — the link between type and schema.

### Test Evidence

- `npm test` on the final code, with the final export in `workflows/`: exit 0.
  `tsc` reported nothing; vitest: 5 files, 89 tests passed.
- `casefile check`: no checks.
- `npm run paste-list`: listed `Verify Evidence` with
  `build/paste/verify-evidence.js`; the file holds no `export` and ends with
  `return runNode($input, $);`. It was byte-identical before and after the
  type `WellFormedFinding` was exported.
- Manual execution in n8n Cloud by Lutz on 2026-12-21, example episode:
  - With the compiled module pasted by mistake, the node failed with
    "Unexpected token 'export'". With the generated code it ran.
  - `Verify Evidence` received 1 item with 8 findings and returned 1 item
    with the keys `guid`, `episodeTitle`, `findings`, `keptCount`,
    `droppedCount`: 8 findings, `keptCount` 8, `droppedCount` 0. A second run
    after the user message was corrected gave the same counts.
  - With the output of `Extract Findings` edited to 9 findings, the ninth a
    copy of the eighth with one word of its quote replaced: 8 findings,
    `keptCount` 8, `droppedCount` 1. The last kept finding had `findingId`
    f008, `segmentStart` 1255, `segmentEnd` 1256, `timeStartSec` 4960.862,
    `timeLabel` 1:22:40 and an empty `speaker`.
  - The node's input panel listed the outputs of `Prepare Transcript` (1
    item), `Fetch Transcript` (1,367 items), `Has Transcript` and
    `Manual Episode` (1 item each).
- Exports, checked with `findExportProblems` before anything was copied:
  - First download, 17,716 bytes: one problem, the user message differed from
    its file by a line break inside a word. Not copied.
  - Second download, 17,714 bytes: no problem. `pinData` is `{}`, no string
    of the form of an OpenAI key, 9 nodes, Retry On Fail on `Fetch Transcript`
    and `Extract Findings`, `Extract Findings` connected to
    `Verify Evidence`. Against the first download only `Extract Findings` and
    `versionId` differ. It was downloaded before the output was edited.
- Temporary probes, all removed:
  - Nine mutations of `nodes/verify-evidence.ts`, each failing exactly one
    test: no minimum quote length, no dash rule, no sorting, no upper index
    bound, no integer rule, a speaker for several speakers, no kind rule, the
    whole transcript instead of the cited segments, the model's values after
    the derived ones. A tenth, the model's fields left out, failed the type
    check.
  - Eight breaks of the link between type and schema. The type check
    reported: the finding without a field of the type, with a field the type
    lacks, the type with a further field, the type with a renamed field. The
    schema tests reported: a renamed field, a further optional field, a
    changed type, a field no longer required.
  - A type-check of the `$` stub in a scratch directory: with the assertion
    it compiles, without it does not.
- Probe outside the repository: the n8n package named under Files Read,
  downloaded from the public registry and read without running it.

### Acceptance Coverage

- **T3-AC-01** — passed — `test/verify-evidence.test.ts`, "keeps a finding
  with its fields when the quote occurs in the cited segment", "keeps a
  finding whose quote differs from the transcript only in …" (case,
  punctuation, typographic quotes, dashes, whitespace), "keeps a finding
  whose quote spans several cited segments".
- **T3-AC-02** — passed — same file, "drops a finding whose quote occurs
  nowhere in the transcript", "… occurs only outside the segments it cites",
  "… is shorter than 8 characters once normalized", "drops a finding with …"
  (five index cases), "… with an empty …" (four fields), "… whose … is not an
  allowed value" (kind, category).
- **T3-AC-03** — passed — same file, "derives ID, time and speaker from the
  segments, whatever the model supplied", "labels the start of segment …",
  "takes time from the first cited segment and speaker from the one with the
  quote", "leaves the speaker empty when the quote …" (three cases).
- **T3-AC-04** — passed — same file, "numbers the kept findings in transcript
  order and counts kept and dropped", "returns one result with count 0 when
  no finding is kept".
- **T3-AC-05** — passed — same file, "allows the kinds and categories that
  the output schema allows".
- **T3-AC-06** — passed — `test/workflow-exports.test.ts`, "reports a Code
  node that reads a node the workflow does not contain".
- **T3-AC-07** — partial — manual execution in n8n, recorded above: with one
  finding whose quote does not occur, `droppedCount` rose from 0 to 1 and
  `keptCount` stayed 8. Manual by design; the agent cannot reach the
  instance.

### Open Issues

- Promoted: the two kinds of apostrophe are not treated alike, so such a
  quote is dropped (→ improvements register).
- Promoted: a quote that spans several segments of one speaker gets an empty
  speaker (→ improvements register).
- Promoted: the export check reads node references only from Code nodes
  (→ improvements register).

### Context for Next Task

- `Verify Evidence` hands on exactly one item
  `{ guid, episodeTitle, findings, keptCount, droppedCount }`, also with zero
  kept findings. A finding has the eleven fields of the model plus
  `findingId` (`f001`, …), `timeStartSec` (seconds, with fractions),
  `timeLabel` and `speaker` (`''` when no single speaker can be named). The
  list is ordered by `segmentStart`.
- The workflow is `Run On Demand` → `Manual Episode` → `Has Transcript` →
  `Fetch Transcript` → `Prepare Transcript` → `Extract Findings` →
  `Verify Evidence`; 9 nodes with the model and the schema.
- The user message and `Verify Evidence` read the episode from
  `Has Transcript`. No pasted content names `Manual Episode` any more.
- A Code node module takes `$input` and, if it reads other nodes, `$`. It
  writes `$('Node Name')` with the name as a literal in single quotes; the
  parameter must keep the name `$`. Further exports are allowed.
- A change to the generator changes the code of every Code node; each must be
  pasted again, and the export check fails until then.
- A change to the fields of a finding touches the schema, `ExtractedFinding`
  and `WellFormedFinding`, and `test/support/valid-finding.ts`; the type
  check and the schema tests name what is missing.
- `build/nodes/` holds compiled modules, `build/paste/` the code to paste.
  "Unexpected token 'export'" in n8n means the compiled module was pasted.
- In the n8n editor a Code node shows the fields Mode, Language and
  JavaScript and the button "Execute step"; the output panel has an edit and
  a pin control. The output of a node can be edited to test the next node.
- A download can be checked before it is copied: call `findExportProblems`
  from `test/support/workflow-export-check.ts` on the parsed file.
- Screenshots of n8n panels show real transcript text. Counts, key names,
  indices and times are enough for a log.

### Git State

`git diff --stat`, taken before this log was written:

```
 docs/improvements.md                  |  3 +++
 docs/n8n-setup.md                     | 14 +++++++++---
 nodes/prepare-transcript.ts           |  4 ++--
 prompts/extract-findings.user.md      |  2 +-
 test/findings-schema.test.ts          | 24 +++++++++-----------
 test/support/run-node-code.ts         | 11 +++++----
 test/support/workflow-export-check.ts | 30 +++++++++++++++++++++++++
 test/workflow-exports.test.ts         | 42 ++++++++++++++++++++++++++++++-----
 tools/node-code.ts                    |  8 +++++--
 tools/node-contents.ts                |  6 +++++
 workflows/sf-analyze-episode.json     | 38 +++++++++++++++++++++++++------
 11 files changed, 144 insertions(+), 38 deletions(-)
```

`git status --short`; placeholder entries created by the agent's sandbox are
left out:

```
 M docs/improvements.md
 M docs/n8n-setup.md
 M nodes/prepare-transcript.ts
 M prompts/extract-findings.user.md
 M test/findings-schema.test.ts
 M test/support/run-node-code.ts
 M test/support/workflow-export-check.ts
 M test/workflow-exports.test.ts
 M tools/node-code.ts
 M tools/node-contents.ts
 M workflows/sf-analyze-episode.json
?? nodes/verify-evidence.ts
?? test/support/valid-finding.ts
?? test/verify-evidence.test.ts
```

### Sessions

- claude-code 7004c136-3f53-46c3-af76-f367c98f7662 (2026-12-21) — transcript: ~/.claude/projects/-home-lutz-projects-sf-research-companion-n8n/7004c136-3f53-46c3-af76-f367c98f7662.jsonl
