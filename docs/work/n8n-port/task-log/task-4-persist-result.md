# Task 4 — Persist the analysis result

### Task

`SF Analyze Episode` now stores the kept findings of an episode in the data
table `sf_findings` and the state of the episode in `sf_episodes`, replaces
both when the episode is analyzed again, and the export check reports a
`Save Episode` that records another model or prompt version than the
extraction uses.

### Status

DONE. Independent review has not been performed. T4-AC-05 is covered by
automated tests; T4-AC-01 to T4-AC-04 by manual executions in n8n, as the plan
provides. T4-AC-04 holds with a limit that is recorded under Acceptance
Coverage.

### Runtime model

One run from `Verify Evidence` on, with the two tables. `Verify Evidence`
still hands on one item; the paste loop in the Task 2 log still holds, and
`Split Findings` is one more entry in `tools/node-contents.ts`.

```mermaid
sequenceDiagram
    participant V as Verify Evidence
    participant C as Clear Findings
    participant S as Split Findings
    participant I as Insert Finding
    participant E as Save Episode
    participant F as sf_findings
    participant T as sf_episodes

    V->>C: one item { guid, episodeTitle, findings, keptCount, droppedCount }
    C->>F: delete the rows of this guid
    F-->>C: the deleted rows
    C->>S: first branch: the deleted rows, or one empty item
    S->>V: $('Verify Evidence').first().json
    S->>I: one item per finding { guid, episodeTitle, …finding }
    I->>F: insert, fields mapped to columns by name
    Note over S,I: with no finding, Split Findings emits nothing and Insert Finding does not run
    C->>E: second branch, runs after the first because it lies below it
    E->>T: upsert by guid: done, both counts, model, promptVersion, analyzedAt
    Note over T: false branch of Has Transcript: Mark Skipped upserts by guid, status skipped_no_transcript
```

### Files Modified

- `nodes/split-findings.ts` (new) — the Code node's module: one item per
  finding, with the episode's `guid` and title.
- `nodes/verify-evidence.ts` (modified) — exports the types `VerifiedFinding`
  and `VerificationResult`; the compiled code is unchanged.
- `tools/node-contents.ts` (modified) — entry for `Split Findings`.
- `test/split-findings.test.ts` (new) — three tests for the node.
- `test/support/workflow-export-check.ts` (modified) — reports a
  `Save Episode` whose model or prompt version differs from the model of
  `OpenAI Chat Model` or the version in the system message.
- `test/workflow-exports.test.ts` (modified) — three cases for that check.
- `workflows/sf-analyze-episode.json` (modified) — exported by Lutz, now with
  `Clear Findings`, `Split Findings`, `Insert Finding`, `Save Episode`,
  `Mark Skipped`, `Create sf_episodes` and `Create sf_findings`; 16 nodes.
- `docs/n8n-setup.md` (modified) — both tables with columns and types, how
  the two Create nodes set them up, the settings the writing nodes depend on,
  the new case of the export check.
- `docs/improvements.md` (modified) — five entries from this task.

### Files Read (Context Only)

- `docs/work/n8n-port/plan.md` — preamble and Task 4 block; one line of the
  Task 5 block, found by a search for `keptCount`.
- `docs/work/n8n-port/task-log/task-3-verify-evidence.md`, and single lines
  of `docs-initial-plan.md` and `task-2-extract-findings.md`.
- `docs/specs/sf-research-companion-n8n.md` — single lines found by searches
  for re-analysis, retry, the counts and the table columns.
- The repository's nodes, tools, tests, prompts, schema, setup notes, the
  improvements register and the export.
- `n8n-nodes-base` 3.6.6, downloaded from the public registry into a scratch
  directory and read only: the Data Table node (`DataTable.node.js`, the row
  and table operations, `common/*.js`, the row schemas) and
  `Transform/SplitOut/SplitOut.node.js`.

### Key Decisions

- **`Split Findings` is a Code node that reads `Verify Evidence` by name.**
  The delete operation of the Data Table node returns the rows it deleted,
  not its input (read in the package source, seen in the runs). A Split Out
  behind `Clear Findings`, as planned, finds no `findings` list. Rejected: an
  Edit Fields node that emits the item of `Verify Evidence` again, followed
  by the planned Split Out; it needs one more node and 17 column mappings by
  hand, two of them as node references.
- **`Insert Finding` maps automatically.** `Split Findings` emits exactly the
  columns of `sf_findings`, so no mapping is typed and none can name a field
  that no longer exists.
- **`Save Episode` is a second branch behind `Clear Findings`, below
  `Split Findings`.** n8n runs the branches of one output one after the
  other, the upper one first, so `done` is written after the insert. The
  order is not needed for correctness: both branches lie behind the delete.
  Rejected: an If node in front of the split that would make the order
  explicit; the plan of Task 5 names an If `Has Findings` behind
  `Save Episode` on the same condition. Rejected: `Save Episode` in front of
  the split, which writes `done` before the findings are stored.
- **A second run replaces, as specified.** Lutz asked why a second run is
  allowed at all. It cannot be forbidden, only given a meaning: the spec
  names the retry of a failed execution as the way to recover and re-analysis
  after a prompt change as a purpose of the on-demand run, and the checks of
  this task run one episode four times. A guard that refuses a second run
  would replace the delete node by another node and add manual clean-up.
- **`Verify Evidence` still hands on one item with both counts.** Lutz
  proposed one item per finding and no counts, which saves `Split Findings`.
  With no finding the node would then emit nothing and the run would end
  before the old rows are deleted and the episode is saved, so both would
  have to move in front of it. Not done: it reopens Task 3 and changes the
  plan of three tasks; Lutz decided against a plan change.
- **Model and prompt version are fixed values in `Save Episode`, as
  planned.** Expressions that read both from the nodes at run time were
  proposed; Lutz chose to leave the fixed values for now. The limit is in the
  improvements register.
- **The check compares within one export:** the values `Save Episode` writes
  with the model of `OpenAI Chat Model` and the first line of the system
  message of `Extract Findings`. That message is already tied to its file.
  An export without `Save Episode` is not checked.
- **Two nodes in the workflow create the tables.** `Create sf_episodes` and
  `Create sf_findings` use the table operation Create of the Data Table node
  with the option Reuse Existing Tables. They hang on no trigger; Execute
  step on the second runs both. Lutz asked whether the paste snippet for
  them belongs in the repository; inside the workflow the export carries the
  table definition. Rejected: a second workflow for the setup, the CSV import
  of the table dialog (how it sets column types was not read), creating 29
  columns by hand.
- **A workflow holds one Manual Trigger.** The first snippet gave the Create
  nodes a trigger of their own and n8n refused it.
- **Every Data Table node selects its table By Name.** The export holds no
  project or table address and works after an import without selecting the
  tables again.
- **`Mark Skipped` writes six columns and leaves the others as they are.**
  The plan asks for the episode fields and the status. The unmapped columns
  are removed from the node's mapping; otherwise the upsert would set them
  to null.
- **The names `Insert Finding` and `Save Episode` stay.** Lutz asked for
  one verb. The operations differ: the first inserts rows that were just
  cleared, the second is an upsert that updates the row from the second run
  on. Task 5 refers to `Save Episode` by name.
- **`Split Findings` declares `$input` as `_$input`.** The generated code
  passes `$input` first for every node, and this node does not use it.
- **The nodes were entered by pasting JSON onto the canvas.** The JSON was
  generated in a scratch directory from the settings worked out for this
  task and from the generated code of `Split Findings`. It is not kept: the
  export records the nodes.
- **No list of the table columns in `tools/`.** Proposed and withdrawn; the
  columns stand in the setup notes, as planned.
- Correction: user — the briefing answered the gap in the planned wiring
  with an If node and a new list file on top of the fix — out of proportion
  to the requirement — both withdrawn before any code was written; the five
  planned nodes remain — no check: a script cannot judge whether a design is
  larger than its requirement.
- Correction: n8n — the instructions said a workflow can hold several manual
  triggers — stated from an assumed n8n behavior, as the menu entry in Task 2
  was — the Create nodes have no trigger — no check: a script cannot tell an
  assumed behavior of n8n from a verified one.

### Review Focus

- **Behavior claims:**
  - After a run the table `sf_findings` holds exactly the kept findings of
    that run for the episode's `guid`, also when the episode was analyzed
    before and when no finding is kept, and `sf_episodes` holds one row for
    the `guid` with status `done` and both counts.
  - A run for an episode without transcript URL writes status
    `skipped_no_transcript` and touches no finding row.
  - `npm test` fails when the exported `Save Episode` writes another model
    than `OpenAI Chat Model` selects or another prompt version than the
    first line of the system message names.
- **Plan deviations:**
  - `Split Findings`: Split Out on the `findings` list → a Code node that
    reads `Verify Evidence` by name, because `Clear Findings` hands on the
    deleted rows.
  - `Insert Finding`: insert one row per finding → the same, with automatic
    mapping instead of one mapping per column.
  - "Create the data table" by Lutz → two nodes in the workflow create both
    tables; Lutz executed them once.
  - "the node setting that lets a node pass on an item" → Always Output Data
    on `Clear Findings`; in addition Execute Once on `Save Episode`, which
    the plan does not name.
  - Check "the same run again" with the pinned output → the second run
    called the model again; the output was pinned for the third run.
  - Not in the plan: the two Create nodes; the entry in
    `tools/node-contents.ts` and the module with its test; the exported
    types of `nodes/verify-evidence.ts`; selecting tables by name.
  - Key Locations incomplete → added `nodes/split-findings.ts`,
    `test/split-findings.test.ts`, `tools/node-contents.ts`,
    `test/support/workflow-export-check.ts`, `nodes/verify-evidence.ts`.
    `testdata/exports/` is named and got no new file.
  - Size: 9 files in the briefing, 8 after the list of table columns was
    withdrawn; 8 in the end, plus the improvements register and this log.
- **Assumptions / choices:**
  - That n8n runs the upper of two branches first is known from n8n's
    description of the execution order `v1`, which the export selects, and
    was seen once: in the first run the finding rows were created 139 ms
    before the episode row. The source was not read.
  - What `Insert Finding` does with a field that is no column of the table
    was not tried.
  - The behavior of the Data Table node is read from `n8n-nodes-base` 3.6.6.
    The versions of four node types in the export equal the defaults of
    that package; the version of the Cloud instance was not compared
    otherwise.
  - Row counts after the second run are concluded from the eight rows that
    `Clear Findings` handed on in the third run, not from a look at the
    table.
- **Scope notes:**
  - `nodes/verify-evidence.ts`, an artifact of Task 3, changed in two
    `export` keywords; its generated code is byte-identical, so nothing was
    pasted again.
  - The plan was not edited.
- **Read next:**
  - `test/support/workflow-export-check.ts`, `provenanceDifferences` — what
    is compared with what, and that an export without `Save Episode` passes.
  - `workflows/sf-analyze-episode.json`, the nodes `Clear Findings`,
    `Save Episode` and `Mark Skipped` — the settings `alwaysOutputData` and
    `executeOnce`, the mapped columns, and the positions of `Split Findings`
    and `Save Episode`.
  - `nodes/split-findings.ts` — the row is the finding spread behind two
    episode fields; nothing names the columns one by one.

### Test Evidence

- `npm test` on the final code, with the final export in `workflows/`: `tsc`
  reported nothing; vitest: 6 files, 96 tests passed.
- `casefile check`: no checks.
- `npm run paste-list`: lists `Split Findings` with
  `build/paste/split-findings.js`. The generated code of `Verify Evidence`
  and `Prepare Transcript` was compared byte by byte with a copy taken
  before the change: identical.
- Manual executions in n8n Cloud by Lutz on 2026-12-22, example episode. No
  transcript text is recorded here.
  - Pasting the first snippet for the tables: n8n refused the trigger with
    "Only one 'Manual Trigger' node is allowed in a workflow".
  - Execute step on `Create sf_findings`, with no trigger in front of the
    two nodes: ran. The table view of `sf_episodes` shows `id`, the twelve
    columns, `createdAt` and `updatedAt`; `publishedAt` and `analyzedAt` are
    dates, both counts numbers. The overview counts 13 and 18 columns, one
    more than the columns created.
  - Run 1, the model called: `Clear Findings` handed on 1 item,
    `Split Findings` 8, `Insert Finding` 8, `Save Episode` 1. The first
    finding row had `findingId` f001, `timeLabel` 42:05, a speaker and
    `id` 1. The episode row: `done`, `findingsCount` 8, `droppedCount` 0,
    `gpt-6-astra`, `n8n-v1`, `publishedAt` and `analyzedAt` stored as dates.
    Finding row created at 09:05:32.881Z, episode row at 09:05:33.020Z.
  - Run 2, the model called again and 8 findings kept again:
    `Clear Findings` handed on 8 items, the rows of run 1 (first row `id` 1,
    created 09:05:32.881Z).
  - Run 3, output of `Extract Findings` pinned and edited to an empty
    findings list: `Verify Evidence` handed on `keptCount` 0 and
    `droppedCount` 0; `Clear Findings` 8 items, the rows of run 2 (created
    09:17:25.204Z, first row again `id` 1); `Split Findings` no output;
    `Insert Finding` and `OpenAI Chat Model` did not run; `Save Episode` 1
    item. Afterwards `sf_findings` held 0 rows and `sf_episodes` 1 row with
    `done` and `findingsCount` 0.
  - Run 4, `transcriptUrl` emptied in `Manual Episode`: only `Run On Demand`,
    `Manual Episode`, `Has Transcript` and `Mark Skipped` ran. Afterwards
    `sf_episodes` held 1 row with `skipped_no_transcript` and an empty
    `transcriptUrl`; `transcriptSource`, `model` and `promptVersion` still
    held the values of run 3.
  - Not reported: whether a normal run followed the clean-up.
- Exports, checked with `findExportProblems` before anything was copied:
  - Download after run 1, 39,712 bytes: no problem. `pinData` is `{}`, no
    string of the form of an OpenAI key, no project or table address, 16
    nodes, `alwaysOutputData` on `Clear Findings`, `executeOnce` on
    `Save Episode`, `Split Findings` above `Save Episode`, the parameters of
    the nine earlier nodes unchanged. Against the pasted JSON default values
    are missing, the column schema lacks one flag, and the empty mapping of
    `Insert Finding` is `{}` instead of `null`.
  - Download after run 4 and the clean-up, 39,712 bytes: no problem. Against
    the first download only `versionId` differs. This file is committed.
- Temporary probes, all removed:
  - Before the n8n work: the previous export with the five nodes to paste
    added passed the export check; with the model in `Save Episode` changed
    it reported the difference.
  - Four mutations of `nodes/split-findings.ts`: the row without `guid`
    failed the build; `guid` taken from the title, rows in reverse order and
    an overwritten `findingId` each failed "emits one row per finding …".
  - Three mutations of the export check: the model not compared and the
    prompt version not compared each failed one test of T4-AC-05; the
    version read from the second line failed all three new tests.
  - The module and the check were compared with saved copies afterwards and
    the tests ran green.
- Outside the repository, in a scratch directory: the n8n package named
  under Files Read, the script that generated the JSON to paste, and two
  scripts that ran the export check on a file.

### Acceptance Coverage

- **T4-AC-01** — partial — manual execution, run 1: 8 kept findings, 8 rows
  inserted with finding ID, time label and speaker, one episode row with
  `done` and both counts. Automated for the content of a row:
  `test/split-findings.test.ts`, "emits one row per finding, with the episode
  and the fields of the finding". Manual by design; the agent cannot reach
  the instance.
- **T4-AC-02** — partial — manual execution, run 2: the rows of run 1 were
  deleted and 8 inserted; run 3 found exactly 8 rows for the episode, and
  the table view after run 3 showed one episode row.
- **T4-AC-03** — partial — manual execution, run 3: 0 finding rows, episode
  row `done` with count 0. Automated for the node: same file, "emits no row
  when no finding is kept".
- **T4-AC-04** — partial — manual execution, run 4: status
  `skipped_no_transcript`, 0 finding rows. Gap: the table was empty because
  of run 3. `Mark Skipped` writes no finding row and deletes none, so an
  episode that was analyzed before keeps its rows.
- **T4-AC-05** — passed — `test/workflow-exports.test.ts`, "reports a Save
  Episode that writes another model than the extraction uses", "reports a
  Save Episode that writes another prompt version than the prompt in use",
  "accepts a Save Episode that writes the model and the prompt version in
  use"; the committed export passes the check.

### Open Issues

- Promoted: `Mark Skipped` leaves the finding rows and the analysis columns
  of an episode that was analyzed before (→ improvements register).
- Promoted: the fixed model and prompt version in `Save Episode` can be
  stale until the next export is checked (→ improvements register).
- Promoted: the order of `Insert Finding` and `Save Episode` depends on the
  position of two nodes on the canvas (→ improvements register).
- Promoted: the table columns are stated in the setup notes and in the two
  Create nodes without a check that ties them (→ improvements register).
- Promoted: untested what `Insert Finding` does with a field that is no
  column (→ improvements register).

### Context for Next Task

- The workflow is `Run On Demand` → `Manual Episode` → `Has Transcript` →
  `Fetch Transcript` → `Prepare Transcript` → `Extract Findings` →
  `Verify Evidence` → `Clear Findings`, then two branches: `Split Findings`
  → `Insert Finding`, and `Save Episode`. The false branch of
  `Has Transcript` ends in `Mark Skipped`. 16 nodes with the model, the
  schema and the two Create nodes.
- `Save Episode` hands on one item, the stored episode row: the twelve
  columns plus `id`, `createdAt`, `updatedAt`. It holds `findingsCount`, not
  `keptCount`; `keptCount` is read with
  `$('Verify Evidence').first().json.keptCount`. `Save Episode` runs once
  per run, also with no finding.
- `Insert Finding` hands on the inserted rows, one item per finding, and
  does not run when no finding is kept.
- `sf_episodes`: `guid`, `title`, `episodeUrl`, `transcriptUrl`,
  `publishedAt`, `status`, `transcriptSource`, `model`, `promptVersion`,
  `analyzedAt`, `findingsCount`, `droppedCount`. This task writes the
  statuses `done` and `skipped_no_transcript`. `sf_findings`: `guid`,
  `episodeTitle` and the fifteen fields of a verified finding.
- Data tables belong to the project; every workflow of the project reads and
  writes them. A column has a name and one of the types string, number,
  boolean, date. n8n enforces no key. The row `id` starts again at 1 once a
  table was emptied, so it does not identify a row over time.
- A change to the fields of a finding now also touches the table
  `sf_findings`, the node `Create sf_findings` and the setup notes. The
  Create nodes do not alter an existing table.
- A change of the model or of the first line of the system message needs the
  same change in `Save Episode`; the export check fails until then.
- n8n facts found here: a node with pinned output is not executed in a
  manual run and hands on the pin; leaving the editor discards the display
  of the last run, pins stay; a workflow holds one Manual Trigger; Execute
  step runs a node and what lies in front of it, also without a trigger;
  nodes can be created by pasting JSON with `nodes` and `connections` onto
  the canvas; a Data Table node with Always Output Data hands on one empty
  item when its operation returned nothing; a date column takes an ISO
  string from an expression.
- The state of the tables on the instance after the checks is not known:
  without a further run the example episode stands as
  `skipped_no_transcript` with no finding rows.
- The transcripts are public; screenshots of n8n panels are fine. The plan's
  rule for the repository and the logs is unchanged: counts, not text.

### Git State

`git diff --stat`, taken before this log and the register entries were
written:

```
 docs/n8n-setup.md                     |  93 +++-
 nodes/verify-evidence.ts              |   4 +-
 test/support/workflow-export-check.ts |  48 ++
 test/workflow-exports.test.ts         |  56 +++
 tools/node-contents.ts                |   6 +
 workflows/sf-analyze-episode.json     | 820 +++++++++++++++++++++++++++++++++-
 6 files changed, 1001 insertions(+), 26 deletions(-)
```

`git status --short`; placeholder entries created by the agent's sandbox are
left out:

```
 M docs/n8n-setup.md
 M nodes/verify-evidence.ts
 M test/support/workflow-export-check.ts
 M test/workflow-exports.test.ts
 M tools/node-contents.ts
 M workflows/sf-analyze-episode.json
?? nodes/split-findings.ts
?? test/split-findings.test.ts
```

### Sessions

- claude-code 273a96d6-4f75-4795-9a6c-18e840782bb4 (2026-12-22) — transcript: ~/.claude/projects/-home-lutz-projects-sf-research-companion-n8n/273a96d6-4f75-4795-9a6c-18e840782bb4.jsonl
