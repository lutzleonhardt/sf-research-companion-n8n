# Task 7 — Hand unseen episodes to the analysis

### Task

`SF Radar` hands every episode that `sf_episodes` does not list to
`SF Analyze Episode` in an execution of its own, the three workflows are
published, and the export check ties the names of the six episode fields
across the four nodes that state them.

### Status

DONE. Independent review has not been performed. Lutz closed the task on
2026-12-29 after the first production run: the workflow is good enough for
its purpose, a work sample. The planned checks for the following run and for
a failing production analysis with its retry were not carried out. T7-AC-01
is covered by that production run, T7-AC-04 in part; T7-AC-02 and T7-AC-03
rest on the node source and the export, not on an observed run.

### Runtime model

One scheduled run of `SF Radar` and the analyses it starts. `sf_episodes` is
the only state: the row with the status `queued` keeps the next run from
starting the episode again.

```mermaid
sequenceDiagram
    participant N as Newest Episodes
    participant U as Unseen Only
    participant Q as Queue Episode
    participant S as Start Analysis
    participant T as sf_episodes
    participant F as From Radar
    participant A as SF Analyze Episode
    participant H as SF Error Handler

    N->>U: five items: guid, title, publishedAt, episodeUrl, transcriptUrl, audioUrl
    U->>T: is there a row with this guid?
    U->>Q: the items without a row; none ends the run
    Q->>T: insert one row per item, status queued
    Q->>S: the inserted rows, without audioUrl
    S->>U: the six fields of the paired item
    S->>F: one call per item, not awaited
    Note over S: the run of the Radar ends here
    F->>A: one item with the six fields, to Has Transcript
    alt transcriptUrl is set
        A->>T: Save Episode upserts by guid, status done
    else transcriptUrl is empty
        A->>T: Mark Skipped upserts by guid, status skipped_no_transcript
    end
    Note over A,H: a failing analysis fails only its own execution
    A-->>H: error event, the row stays queued until the execution is retried
```

### Files Modified

- `workflows/sf-radar.json` (modified) — exported by Lutz: `Unseen Only`,
  `Queue Episode` and `Start Analysis` behind `Newest Episodes`;
  `SF Error Handler` as error workflow; published.
- `workflows/sf-analyze-episode.json` (modified) — exported by Lutz: the
  trigger `From Radar`, connected to `Has Transcript`; published; the nodes
  moved on the canvas.
- `test/support/workflow-export-check.ts` (modified) —
  `episodeFieldDifferences` compares `Start Analysis` and `From Radar` with
  `Manual Episode` as well, with one wording for the three nodes.
- `test/workflow-exports.test.ts` (modified) — the helpers build all four
  nodes; two new cases, the two existing ones adapted.
- `docs/n8n-setup.md` (modified) — the sections "Handing episodes to the
  analysis" and "Publishing and workflow settings", the status `queued`, the
  error workflow for both workflows, the steps after an import.
- `docs/improvements.md` (modified) — one entry resolved, one updated, three
  added.

### Files Read (Context Only)

- `docs/work/n8n-port/plan.md` — preamble and Task 7 block; at wrap-up the
  cross-cutting section.
- `docs/work/n8n-port/task-log/task-6-read-feed.md`, and sections of
  `task-4-persist-result.md`, `task-5-pushover-notifications.md` and
  `docs-initial-plan.md` found by a search for the error workflow, the status
  and the start without waiting.
- Both exports, the export check and its tests, the setup notes, the
  improvements register.
- `n8n-nodes-base` 3.6.6, read only, from the copy an earlier session had
  downloaded: the Data Table node (router, **If Row Does Not Exist**, insert,
  the column mapping), Execute Sub-workflow, the trigger **When Executed by
  Another Workflow** and the functions both share for workflow inputs.
- `n8n` 2.50.20, the newest version of the public package, extracted into a
  scratch directory and read only: how a sub-workflow is loaded and started,
  the hooks that save an execution and start the error workflow, how the
  error workflow is loaded, the retry of an execution, the check before
  publishing.
- n8n documentation, read on 2026-12-29 through a fetch agent: publishing,
  sub-workflows, error handling, executions and retry, concurrency, quota.
- Lutz's downloads of both data tables as CSV, read for counts and statuses
  only, and his three downloaded exports.

### Key Decisions

- **No `Each Episode`.** The plan puts a Loop Over Items node in front of
  `Start Analysis`, because Execute Sub-workflow passes all items into one
  execution. That holds for the default mode. With **Run once for each
  item** the node starts one execution per item, and with **Wait For
  Sub-Workflow Completion** off it does not wait for any of them (read in
  the node). Three nodes instead of four, no connection back. Lutz approved
  the deviation in the briefing.
- **The check of the field names covers four nodes.** `Map Episode`,
  `Start Analysis`, `From Radar` and `Manual Episode` each state the six
  fields. `From Radar` hands on the inputs it declares and fills one it does
  not receive with `null` (read in the node), so a misspelled
  `transcriptUrl` would store every episode as `skipped_no_transcript`
  without an error, and the Radar would not start it again. `Manual Episode`
  is the reference, as before. Not in the plan; Lutz approved it in the
  briefing.
- **One wording for the three compared nodes:** `has the episode field` and
  `lacks the episode field`. The two messages of task 6 said "hands on",
  which fits `Map Episode` only.
- **`Start Analysis` reads the six fields from `Unseen Only`**, with
  `$('Unseen Only').item`, as the plan says. Its input is the row that
  `Queue Episode` inserted, which has no `audioUrl`. The insert pairs row
  and item by position (read in the node); if the table returned the rows
  in another order, each episode would still be started once.
- **`Queue Episode` maps its columns by hand** and takes columns and schema
  from `Mark Skipped`, with the status `queued`. Its items hold `audioUrl`,
  which is no column, and what the automatic mapping does with such a field
  is untested (register, task 4).
- **`From Radar` declares the six inputs** instead of accepting all data, as
  planned. The analysis then gets the same item from both entries.
- **All three workflows are published, the analysis before the Radar.** This
  was the plan's unverified item. A sub-workflow call that does not come
  from a manual run loads the published version and fails with "Workflow is
  not active and cannot be executed" when there is none; a call from a
  manual run loads the saved draft. The trigger of a sub-workflow counts as
  a trigger for publishing. All read in `n8n` 2.50.20.
- **The source of the engine is `n8n` 2.50.20.** The public registry holds
  `n8n-nodes-base` 3.x but no `n8n` 3.x. The defaults of `n8n-nodes-base`
  3.6.6 equal the versions of the nodes that were created by hand on the
  instance (Edit Fields 3.5, If 2.4, HTTP Request 4.5).
- **Five analyses start at once on the first run.** That is the plan: the
  Radar does not wait, and n8n's limit on concurrent executions does not
  apply to sub-workflow executions. Lutz kept it; the first run completed.
- **The remaining checks were dropped by Lutz.** After the first production
  run he said the workflow is good as it is and asked to close the task. The
  following run and the failing analysis with its retry are recorded as not
  observed, here and in the register.
- **Two entries of the register changed.** The question whether the model's
  context holds the longest recent episode is resolved by the first run. The
  entry about `Notify Error` and a failing trigger no longer says that no
  workflow has such a trigger: the Radar now names the handler.

### Review Focus

- **Behavior claims:**
  - A scheduled run of `SF Radar` inserts a row with the status `queued` for
    every episode among the five newest that `sf_episodes` does not list,
    and starts one execution of `SF Analyze Episode` per row.
  - An execution that `From Radar` starts takes the same path as a run on
    demand and ends with the status `done` or `skipped_no_transcript`.
  - `npm test` fails when `Map Episode`, `Start Analysis` or `From Radar`
    states another set of episode field names than `Manual Episode` holds.
- **Plan deviations:**
  - "`Each Episode`: Loop Over Items, batch size 1" → not built;
    `Start Analysis` has the mode **Run once for each item** → the same
    executions with one node fewer.
  - Checks "the following run" and "one failing production analysis and its
    retry" → not carried out; Lutz closed the task after the first run.
  - Check "the executions list of `SF Analyze Episode`" → seen in a
    screenshot of the list of all workflows.
  - "Add the publishing steps and the workflow settings to the setup notes"
    → done, and the check of the field names extended, which the plan does
    not ask for.
  - Key Discovery "One execution per episode needs the Loop Over Items node
    in front" → true for the default mode only.
  - Key Discovery "Unverified: which of the three workflows must be
    published" → settled from the source; observed only that a scheduled
    run calls the published analysis.
  - Key Locations incomplete → added
    `test/support/workflow-export-check.ts` and
    `test/workflow-exports.test.ts`.
  - Size: 5 files in the briefing; 6 in the end, the improvements register
    in addition, plus this log.
- **Assumptions / choices:**
  - The behavior of the engine is read from `n8n` 2.50.20. The version of
    the Cloud instance was not compared.
  - The setup notes state without an observed run: that `Start Analysis`
    fails after the rows are inserted while the analysis is not published;
    that a run of the Radar from the editor calls the draft; that a failing
    analysis starts the error workflow of `SF Analyze Episode`; that a retry
    continues at the failed node; the labels **Retry execution**, **Retry
    with currently saved workflow** and **Retry with original workflow**,
    which are taken from n8n's documentation.
  - That the pushes arrived was not reported. Four were expected, one
    episode has no finding.
  - Whether the run at 16:00 started nothing was not reported.
- **Scope notes:**
  - The nodes of `SF Analyze Episode` have other positions in the export.
    `Split Findings` still lies above `Save Episode`, which the order of the
    two branches depends on.
  - `SF Error Handler` was downloaded again; the file equals the one in the
    repository byte for byte and was not copied.
  - The plan was not edited.
- **Read next:**
  - `workflows/sf-radar.json`, the nodes `Unseen Only`, `Queue Episode` and
    `Start Analysis` — the hand-over; nothing but the field names has an
    automated test.
  - `test/support/workflow-export-check.ts`, `episodeFieldDifferences` —
    what it reads from each of the four nodes, and that a missing node
    counts as a node without fields.
  - `docs/n8n-setup.md`, "Publishing and workflow settings" — which
    statements come from the source instead of a run.

### Test Evidence

- `npm test` on the final code, with the final exports in `workflows/`:
  `tsc` reported nothing; vitest: 6 files, 104 tests passed.
- `npm test` before the exports arrived, with the code final: 103 passed, 1
  failed, the comparison on the real exports with twelve differences, six
  fields each for the missing `Start Analysis` and `From Radar`.
- `casefile check`: no checks.
- First production run on 2026-12-29, after Lutz had emptied both tables and
  published `SF Analyze Episode` and `SF Radar`:
  - Screenshot of the executions list: five executions of
    `SF Analyze Episode`, ids 39 to 43, all started at 15:00:29 GMT+1, all
    with the status Success, run times 10.068 s, 24.152 s, 32.901 s,
    1 m 15.58 s and 1 m 56.507 s. No execution of `SF Radar` at that time;
    its successful executions are not saved, and id 38 is absent from the
    list.
  - The same screenshot shows one manual execution of `SF Radar`, id 37, at
    14:36:17, 1.976 s, Success. How many items `Unseen Only` handed on in it
    was not reported.
  - `sf_episodes`, downloaded as CSV at 15:15: five rows, all `done`, model
    `gpt-6-astra`, prompt version `n8n-v1`, transcript source `feed`,
    analyzed between 14:00:39 and 14:02:25 UTC. Kept findings per episode,
    from the newest to the oldest: 23, 0, 8, 3, 31; dropped: 0 in all five.
    The oldest of the five is the 295-minute episode.
  - `sf_findings`, downloaded at 15:14: 65 rows, per episode as many as the
    episode's `findingsCount`, no pair of `guid` and `findingId` twice, no
    row without an episode row.
- Exports, downloaded at 17:00 and checked with `findExportProblems` and
  `episodeFieldDifferences` before they were copied:
  - `SF Radar`, 14,300 bytes: no problem. `pinData` is `{}`, `active` is
    true, `errorWorkflow` holds the id of the handler,
    `saveDataSuccessExecution` is `none`. Ten nodes in one chain. The
    parameters of `Unseen Only` and `Start Analysis` equal the pasted JSON;
    `Queue Episode` equals it without `operation`, whose value was the
    default. The seven earlier nodes are unchanged.
  - `SF Analyze Episode`, 42,793 bytes: no problem. `pinData` is `{}`,
    `active` is true. 19 nodes; `From Radar` is connected to
    `Has Transcript` and equals the pasted JSON without `inputSource`, whose
    value was the default. No earlier node changed apart from its position.
  - No difference in the field names across the four nodes.
  - No string of the form of a key. The one long string in each export is
    the id of the instance, which the earlier exports hold too.
- Temporary probes, all in a scratch directory outside the repository:
  - The script that generated the JSON to paste merged it into copies of
    the two exports in memory and ran both checks on them: no problem, no
    difference.
  - The script that inspected the downloaded exports and compared them with
    the pasted JSON and with the exports in the repository.
  - The extracted packages and the registry metadata of `n8n` and
    `n8n-nodes-base`.

### Acceptance Coverage

- **T7-AC-01** — partial — production run of 15:00: five rows, five
  executions, every episode `done` once. Manual by design; the agent cannot
  reach the instance.
- **T7-AC-02** — skipped — no following run was reported; Lutz closed the
  task before. From the source: `Unseen Only` hands on an item only when no
  row matches its `guid`, and with no item the nodes behind do not run.
- **T7-AC-03** — skipped — not observed, for the same reason. The export
  shows that `Unseen Only` compares the `guid` and nothing else.
- **T7-AC-04** — partial — five executions with ids and run times of their
  own, started in the same second. That a failing one leaves the others
  complete was not observed; none failed, and the forced failure was not
  carried out.
- **XC-01** — skipped — no failing production analysis and no retry were
  carried out (→ improvements register).
- **XC-02** — passed for the three exports — `test/workflow-exports.test.ts`,
  "hold what the repository pastes into their nodes and carry no pinned
  data".
- **XC-03** — partial — four of the five episodes have findings in
  `sf_findings` after a run that nobody started by hand. The pushes were not
  reported.

### Open Issues

- Promoted: the following run, the failing analysis and its retry were not
  observed (→ improvements register).
- Promoted: an episode whose analysis failed stays `queued` until someone
  retries the execution (→ improvements register).
- Promoted: what the setup notes say about publishing is read from another
  version of n8n than the instance may run (→ improvements register).
- Not added to the register: the export check does not cover the mode of
  `Start Analysis`, the option for waiting, the error workflow or whether a
  workflow is published; the entry from task 2 about node settings covers
  it.

### Context for Next Task

- No further task is planned on this branch. N3 and N4 of the spec have no
  plan, and Lutz said the repository has served its purpose as a work
  sample.
- `sf_episodes` now has three statuses. `Queue Episode` of the Radar writes
  `queued`; `Save Episode` writes `done` and `Mark Skipped`
  `skipped_no_transcript`, both by upsert on `guid`.
- `SF Analyze Episode` has two entries to `Has Transcript`: `Manual Episode`
  for a run on demand and `From Radar` for a call from the Radar. The nodes
  behind read the episode from `Has Transcript`.
- The Radar's scheduled runs call the published version of the analysis. A
  change there takes effect after publishing again.
- A successful scheduled run of the Radar leaves no entry in the executions
  list. It shows in the analyses it started and in a missing id.
- The state of the tables after the first run: five episodes, all `done`,
  and 65 findings.
- The public registry has no `n8n` 3.x. `n8n-nodes-base` 3.6.6 matches the
  node versions of the instance; the engine was read in `n8n` 2.50.20.
- n8n facts found here: saving a pasted node drops parameters that hold the
  default. The connections between pasted and existing nodes were drawn by
  hand; whether n8n would keep such a connection from pasted JSON was not
  tried.
- Pasting the three Radar nodes from the 305-line file did nothing at first.
  n8n ignores a paste that is not complete JSON without a message. The
  cause was not established; the proposed way was to put the file on the
  clipboard with `wl-copy`, and which way worked was not reported.

### Git State

`git diff --stat`, taken before this log and the three new register entries
were written:

```
 docs/improvements.md                  |   4 +-
 docs/n8n-setup.md                     |  98 +++++++++--
 test/support/workflow-export-check.ts |  46 +++--
 test/workflow-exports.test.ts         |  61 +++++--
 workflows/sf-analyze-episode.json     | 113 ++++++++----
 workflows/sf-radar.json               | 319 +++++++++++++++++++++++++++++++++-
 6 files changed, 567 insertions(+), 74 deletions(-)
```

`git status --short`; placeholder entries created by the agent's sandbox are
left out:

```
 M docs/improvements.md
 M docs/n8n-setup.md
 M test/support/workflow-export-check.ts
 M test/workflow-exports.test.ts
 M workflows/sf-analyze-episode.json
 M workflows/sf-radar.json
```

### Sessions

- claude-code ed78d46c-5f42-45b3-9949-42f43119187b (2026-12-29) — transcript: ~/.claude/projects/-home-lutz-projects-sf-research-companion-n8n/ed78d46c-5f42-45b3-9949-42f43119187b.jsonl
