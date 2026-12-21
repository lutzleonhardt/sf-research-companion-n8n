# Task 2 — Extract findings with the LLM

### Task

Added the model call to `SF Analyze Episode`: a Basic LLM Chain with its system
prompt, user message and output schema kept as repository files, and one list
that says which file is pasted into which field of which node.

### Status

DONE. Independent review has not been performed. All four acceptance criteria
are covered; T2-AC-04 by a manual execution in n8n, as the plan provides.

### Runtime model

How a text travels from the repository into an n8n node, what the chain does
with it, and how the export check closes the loop. It replaces the picture in
the Task 1 log: the list and the paste list are new, the model call is new.

```mermaid
sequenceDiagram
    participant L as tools/node-contents.ts (list)
    participant P as npm run paste-list
    participant U as Lutz
    participant N as n8n: Extract Findings + Findings Schema
    participant M as gpt-6-astra
    participant W as workflows/*.json
    participant C as export check (npm test)

    L->>P: entries: node, node type, field, file
    P->>U: per node: field and file to copy (Code node: generated into build/paste/)
    U->>N: open file, select all, paste into the field
    N->>M: system message, user message with the transcript, schema as format instructions
    M-->>N: JSON text
    N->>N: parser validates against the schema, item is { output: { findings } }
    N->>W: Download
    W->>C: the text each listed field holds
    L->>C: the text each entry yields
    C-->>U: fails on a difference, a node without an entry, or pinned data
```

n8n does not validate with the schema file as written: the parser converts it
to zod, wraps it in a key `output`, and tells the model the wrapped schema in
the user message. A result that does not fit fails the node, and Retry On Fail
repeats the call.

### Files Modified

- `prompts/extract-findings.system.md` (new) — the system prompt; first line
  `Prompt version: n8n-v1`.
- `prompts/extract-findings.user.md` (new) — the user message with the n8n
  expressions for title and transcript.
- `schemas/findings-schema.json` (new) — the output schema, draft-07, no `$ref`.
- `tools/node-contents.ts` (new) — the list of everything pasted into a node,
  with `textToPaste` and `fileToCopy`.
- `tools/paste-list.ts` (new) — prints the list per node and writes the code
  for Code nodes to `build/paste/`; takes the place of
  `tools/print-node-code.ts`.
- `tools/print-node-code.ts` (deleted) — replaced by `tools/paste-list.ts`.
- `tools/node-code.ts` (modified) — `nodeCode` takes the module file instead
  of the node name.
- `test/findings-schema.test.ts` (new) — schema tests with Ajv.
- `test/node-contents.test.ts` (new) — every entry yields text, no file and no
  field of a node is named twice.
- `test/support/workflow-export-check.ts` (modified) — compares every listed
  field of a Code, chain or parser node and reports a node without an entry.
- `test/workflow-exports.test.ts` (modified) — cases for the chain and the
  parser, the node without an entry, the fixed-value user message.
- `test/support/run-node-code.ts`, `test/prepare-transcript.test.ts`
  (modified) — the generated-code test names the module file.
- `testdata/exports/chain-messages-differ.json`,
  `testdata/exports/schema-differs.json` (new) — synthetic exports for the
  failure cases.
- `package.json`, `package-lock.json` (modified) — `ajv` as dev dependency;
  the script `paste-list` replaces `node-code` and `copy:prepare-transcript`.
- `workflows/sf-analyze-episode.json` (modified) — exported by Lutz, now with
  `Extract Findings`, `OpenAI Chat Model` and `Findings Schema`.
- `docs/n8n-setup.md` (modified) — the list, pasting, messages and schemas,
  OpenAI credential and model.
- `docs/improvements.md` (modified) — four entries from this task.
- `docs/work/n8n-port/plan.md` (modified) — Task 2 block and one sentence in
  the preamble amended; schema file name changed in two later tasks.

### Files Read (Context Only)

- `docs/work/n8n-port/task-log/task-1-prepare-transcript.md`
- `../sf-research-companion/src/lib/analysis/prompt.ts` — the predecessor's
  system prompt and user prompt.
- Packages unpacked in a scratch directory, read only:
  `@n8n/n8n-nodes-langchain` 3.6.7 (`ChainLlm`, its `config`, `promptUtils`,
  `chainExecutor`, `responseFormatter`; `OutputParserStructured`;
  `N8nStructuredOutputParser`; `schemaParsing`; `LmChatOpenAi`;
  `AnthropicApi.credentials`) and `@n8n/json-schema-to-zod` 2.4.0 (the
  parsers for objects, strings, numbers, enums, arrays and type lists).

### Key Decisions

- **One list for everything that is pasted by hand.** `tools/node-contents.ts`
  holds one entry per pasted text: node name, node type, field, source file.
  The first cut derived the file from the node name by a rule and kept the
  node types as constants in the check; nothing said in one place what belongs
  together. The list is the only source, and the paste list and the export
  check read it.
- **The file is the key of an entry.** A chain has two entries, so the node
  name is not unique. `textToPaste` takes the source file.
- **The field is a closed type.** `Field` lists the four labels of the n8n
  editor. The check selects the export parameter by field, and a typo in the
  list fails the type check.
- **One paste list instead of a copy script per text.** `npm run paste-list`
  shows, per node, each field and the file to copy. Copy scripts per text
  came first and grew to four for three nodes; a further node now needs only
  a list entry, and no clipboard tool is involved. Rejected: one output with
  all texts under headings, because selecting a part by hand is where pasting
  goes wrong. This supersedes the Task 1 decision "Clipboard script per node".
- **Only code is generated.** Prompts and the schema are the text to paste as
  they are. For a Code node the paste list writes the generated code to
  `build/paste/`.
- **Whitespace at the end of a held text does not count.** A file ends with a
  line break, and a field in n8n can end with one that the editor does not
  show; a failure on an invisible difference would cost more than it guards.
  This also applies to Code nodes and supersedes the exact comparison of
  Task 1.
- **The user message must be an expression.** An export marks expression mode
  with a leading `=`. The check takes the text behind it and treats a fixed
  value as a difference, because n8n would send the placeholders unfilled.
- **A message without a type is the system message.** The export leaves the
  default type out; the check also accepts the explicit type name.
- **The system prompt does not prescribe the outer JSON object.** n8n wraps
  the schema in `output` and states the wrapped schema itself.
- **No `additionalProperties: false`.** n8n then drops further keys instead of
  failing a call of about 50,000 tokens. Read from n8n's source, not observed.
- **Schema file without descriptions.** The prompt explains the fields; the
  schema states structure only, so each rule has one place.
- **`pasteNote` on an entry.** Pasted into the one-line field Message, the
  system prompt lost its line breaks; the dialog "Edit Message" keeps them.
  The note is printed by the paste list and stands in the setup notes.
- **The title comes from `$('Manual Episode').first()`.** `Prepare Transcript`
  hands on only `segments` and `promptText`, and after it merges 1,367 items
  into one, n8n has no item pairing for `.item`.
- **Schema file name `findings-schema.json`** instead of `findings.schema.json`,
  chosen while the file name still followed from the node name; kept.
- **The task was not split.** The list, the paste list and the user message
  file came up while Lutz built the nodes; the real export was needed to show
  that the check reads n8n's actual shape.
- Correction: user — the schema test read as if it showed what n8n enforces —
  Ajv runs only in the test, n8n validates with its own conversion to zod — a
  comment in the test states the limit — no check: a judgment about what a
  test claims, which a script cannot detect.
- Correction: user — files were tied to nodes by a naming rule, with the node
  types as constants in the check — after two weeks nobody knows what goes
  where — one list of units, read by tooling and check — no check: the export
  check reports a node without an entry, and `test/node-contents.test.ts`
  guards the list.
- Correction: user — the user message existed only in the chat instructions
  while the other pasted texts were in the list — inconsistent, and it could
  change unnoticed — it is a file and a list entry — no check: a script cannot
  know of a pasted text that the list does not name.
- Correction: user — instructions and setup notes named a menu entry
  "Credentials" that this n8n version does not have — written from an assumed
  interface — the notes describe creating the credential from the node — no
  check: a script cannot verify a description of the n8n editor. Related to
  the correction in `docs-initial-plan.md` about assumed n8n data shapes.

### Review Focus

- **Behavior claims:**
  - `npm test` fails when an export holds, in a listed field, another text
    than the repository yields, when a Code, Basic LLM Chain or Structured
    Output Parser node has no entry in the list, or when the user message is a
    fixed value.
  - The schema accepts a finding with all eleven fields and rejects one with
    an unknown category or kind, a missing field, an empty text field, or a
    segment index that is negative, fractional or a string.
  - In n8n, a run for the example episode returns one item
    `{ output: { findings } }` with 8 findings.
- **Plan deviations** (the task block was amended in place; this compares with
  the block as approved):
  - Export check for system message and schema by fixed node → check driven by
    `tools/node-contents.ts`, which also reports a node without an entry —
    Lutz's request for one explicit assignment.
  - User message only as node setting → file `prompts/extract-findings.user.md`,
    checked like the other texts — Lutz's request.
  - `schemas/findings.schema.json` → `schemas/findings-schema.json`.
  - Key Locations incomplete → added `tools/node-contents.ts`,
    `tools/paste-list.ts`, `test/node-contents.test.ts`; `tools/node-code.ts`,
    `test/support/run-node-code.ts` and `test/prepare-transcript.test.ts`
    changed; `tools/print-node-code.ts` removed.
  - Not in the plan: the script `paste-list` replaces the scripts of Task 1.
  - "Create an OpenAI credential" as a separate step → created from the node.
  - Size: 12 files in the briefing, about 14 accepted with the list; 21 paths
    in the end, plus this log.
- **Assumptions / choices:**
  - That n8n rejects a result that does not fit the schema, and that it drops
    further keys, is read from the source of version 3.6.7. The run showed
    only that a fitting result passes.
  - The first export lacked Retry On Fail on `Extract Findings`. The check
    does not look at node settings; it was found by reading the export.
  - The findings count and the languages were read from Lutz's screenshots.
    The content of four findings was visible; all eight passed the parser.
  - The four field labels in the list match the n8n editor as seen in the
    screenshots.
- **Scope notes:**
  - Plan edits outside the Task 2 block: one sentence in the preamble, and the
    schema file name in the blocks of Task 3 and Task 4.
  - The tooling of Task 1 changed: `nodeCode` signature, the removed scripts,
    the comparison of Code nodes.
- **Read next:**
  - `tools/node-contents.ts`, `NODE_CONTENTS` and `textToPaste` — the single
    source that paste list and check depend on.
  - `test/support/workflow-export-check.ts`, `differencesFromRepository` and
    `textHeldBy` — which export parameter stands for which field.
  - `prompts/extract-findings.system.md` — the rules the model works by.

### Test Evidence

- `npm test` on the final code, with the final export in `workflows/`: exit 0.
  `tsc` reported nothing; vitest: 4 files, 49 tests passed.
- `casefile check`: no checks.
- `npm run paste-list`: printed the four fields of the three nodes with their
  files and the two paste notes, and wrote
  `build/paste/prepare-transcript.js`, which is identical to the `jsCode` in
  the export.
- Lockfile: 100 `resolved` addresses, all on `https://registry.npmjs.org/`.
- Manual execution in n8n Cloud by Lutz on 2026-12-21, example episode, one
  run:
  - `Extract Findings` returned 1 item with the key `output`, in it
    `findings` with 8 entries. Each visible finding had the eleven fields of
    the schema, `version` as null, the segment indexes as numbers.
  - `question`, `whyOpen` and `howResearchCouldHelp` were English, `quote`
    German, in the four findings whose content was visible.
  - 48,184 tokens; `Extract Findings` took 30.7 s, the whole run 33.4 s.
  - Item counts along the chain: 1, 1,367, 1, 1.
- Pasted directly into the field Message, the system prompt arrived as one
  line; pasted in the dialog "Edit Message" it kept its line breaks. The
  export holds it with 56 line breaks.
- Final export, checked before it was copied into the repository: 8 nodes,
  `pinData` is `{}`, no string of the form of an OpenAI key; the model node
  holds a credential reference with id and the name "OpenAI account"; model
  `gpt-6-astra`, options `{}`; Retry On Fail on `Fetch Transcript` and
  `Extract Findings`; the system message entry has no `type`; the user
  message starts with `=`. Against the export before it, which lacked Retry
  On Fail on `Extract Findings`, only that node differs.
- Temporary probes, all removed:
  - A copy of the real export in `workflows/` with the system message, the
    user message's `=`, the schema and the name of `Prepare Transcript`
    changed: `npm test` failed and listed all four problems.
  - An export copy with a chain "edited in n8n" and a parser named
    `Renamed Schema`, under the earlier naming rule: the test failed with a
    file-not-found error.
  - `tools/paste-list.ts` and its predecessor run with stdout discarded, with
    no argument and with an unknown name: hints and usage as expected.
- Probes outside the repository, in a scratch directory: the n8n packages
  named under Files Read, downloaded from the public registry and read
  without running anything from them.

### Acceptance Coverage

- **T2-AC-01** — passed — `test/findings-schema.test.ts`, "accepts a finding
  that has every field with an allowed value", "rejects a finding with an
  unknown …", "rejects a finding without …".
- **T2-AC-02** — passed — same file, "contains no $ref, which the n8n parser
  does not support".
- **T2-AC-03** — passed — `test/workflow-exports.test.ts`, "reports a chain
  whose messages differ from its prompt files", "reports a chain without
  messages", "reports a parser whose schema differs from its schema file".
- **T2-AC-04** — partial — manual execution in n8n, recorded above: 8
  findings in the schema's shape, languages as required in the four findings
  seen. Manual by design; the agent cannot reach the instance.

### Open Issues

- Promoted: the schema tests validate with Ajv, n8n with its own conversion;
  that n8n rejects an invalid result is not tested (→ improvements register).
- Promoted: the export check does not cover node settings such as Retry On
  Fail and the model name (→ improvements register).
- Promoted: the category list has no entry for characters, music or
  production history; every finding seen fell into `other`
  (→ improvements register).
- Promoted: unverified whether the model's context holds the longest recent
  episode (→ improvements register).

### Context for Next Task

- `Extract Findings` hands on one item `{ output: { findings: [...] } }`. A
  finding has `game`, `platform`, `version` (string or null), `category`,
  `kind`, `question`, `quote`, `whyOpen`, `howResearchCouldHelp`,
  `segmentStart`, `segmentEnd`. The segments are not in that item; they are
  in the output of `Prepare Transcript`.
- Adding content for a node: a source file, one entry in
  `tools/node-contents.ts`, and for a Code node a test that calls
  `runNodeCode('<module file>', $input)`. `npm run paste-list` then shows it.
  A new field label needs a member of `Field` and a case in `textHeldBy`.
- A Code, Basic LLM Chain or Structured Output Parser node without an entry
  fails `npm test`.
- An n8n field with one line turns the line breaks of a pasted text into
  spaces; use the field's dialog. An entry can carry such a hint as
  `pasteNote`.
- An expression that needs data of an earlier node behind `Prepare Transcript`
  uses `$('<node>').first()`, not `.item`.
- A credential is created from the node that needs it. An export holds its id
  and name only.
- Check a download before copying it into `workflows/`: `pinData` must be
  empty, since pinned data would bring real transcript text into the
  repository. Lutz pins the output of `Extract Findings` after exporting.
- Screenshots of n8n output panels show real transcript text. Counts and key
  names are enough for a log.
- In the agent's sandbox, `npm` outside the project directory uses another
  registry; pass `--registry https://registry.npmjs.org/` there.

### Git State

`git diff --stat`, taken before this log was written:

```
 docs/improvements.md                  |   4 ++
 docs/n8n-setup.md                     |  76 +++++++++++++++++-----
 docs/work/n8n-port/plan.md            |  20 ++++--
 package-lock.json                     |  62 ++++++++++++++++++
 package.json                          |   4 +-
 test/prepare-transcript.test.ts       |   2 +-
 test/support/run-node-code.ts         |   8 +--
 test/support/workflow-export-check.ts |  97 ++++++++++++++++++++++++++--
 test/workflow-exports.test.ts         |  86 +++++++++++++++++++++++--
 tools/node-code.ts                    |  14 ++--
 tools/print-node-code.ts              |   9 ---
 workflows/sf-analyze-episode.json     | 117 ++++++++++++++++++++++++++++++----
 12 files changed, 431 insertions(+), 68 deletions(-)
```

`git status --short`; placeholder entries created by the agent's sandbox are
left out:

```
 M docs/improvements.md
 M docs/n8n-setup.md
 M docs/work/n8n-port/plan.md
 M package-lock.json
 M package.json
 M test/prepare-transcript.test.ts
 M test/support/run-node-code.ts
 M test/support/workflow-export-check.ts
 M test/workflow-exports.test.ts
 M tools/node-code.ts
 D tools/print-node-code.ts
 M workflows/sf-analyze-episode.json
?? prompts/
?? schemas/
?? test/findings-schema.test.ts
?? test/node-contents.test.ts
?? testdata/exports/chain-messages-differ.json
?? testdata/exports/schema-differs.json
?? tools/node-contents.ts
?? tools/paste-list.ts
```

### Sessions

- claude-code a429b95a-a8d5-43a5-8bdb-4016c9fa9cfa (2026-12-21) — transcript: ~/.claude/projects/-home-lutz-projects-sf-research-companion-n8n/a429b95a-a8d5-43a5-8bdb-4016c9fa9cfa.jsonl
