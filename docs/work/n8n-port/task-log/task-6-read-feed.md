# Task 6 — Read the newest episodes from the feed

### Task

The new workflow `SF Radar` turns the public feed into the five newest
episodes with the six fields that `SF Analyze Episode` takes, and a test ties
the names of those fields to `Manual Episode`.

### Status

DONE. Independent review has not been performed. T6-AC-01 to T6-AC-03 are
covered by manual executions in n8n, as the plan provides; the added
comparison of field names is covered by automated tests. The workflow is not
published and writes to no table; both belong to Task 7.

### Runtime model

One run of `SF Radar`. Nothing is connected behind `Newest Episodes` yet.

```mermaid
sequenceDiagram
    participant T as Every Hour
    participant F as Fetch Feed
    participant P as Podigee
    participant X as Parse Feed
    participant S as Split Episodes
    participant M as Map Episode
    participant O as Sort By Date
    participant N as Newest Episodes

    T->>F: one item, every hour once the workflow is published
    F->>P: GET /feed/mp3, retried on failure
    P-->>F: the whole feed as text
    F->>X: { data: feed text }
    X->>S: { rss: { channel: { item: [one object per episode] } } }
    S->>M: one item per episode with all feed fields
    M->>O: one item per episode: guid, title, publishedAt, episodeUrl, transcriptUrl, audioUrl
    O->>N: the same items, newest first
    Note over N: hands on the first five
```

### Files Modified

- `workflows/sf-radar.json` (new) — exported by Lutz: seven nodes from
  `Every Hour` to `Newest Episodes`; not published; successful production
  executions are not saved.
- `test/support/workflow-export-check.ts` (modified) —
  `episodeFieldDifferences` names every field that only one of `Map Episode`
  and `Manual Episode` has.
- `test/workflow-exports.test.ts` (modified) — two cases for that comparison
  on synthetic exports and one on the two real exports.
- `docs/n8n-setup.md` (modified) — the section "Reading the feed" and the new
  case in the list of what `npm test` reports.
- `docs/improvements.md` (modified) — two entries from this task.

### Files Read (Context Only)

- `docs/work/n8n-port/plan.md` — preamble and Task 6 block. At wrap-up, the
  lines of the Task 7 block and of the cross-cutting section that match
  "publish", "error workflow" and "first run", to assign open issues.
- `docs/work/n8n-port/task-log/task-5-pushover-notifications.md`, and single
  lines of `docs-initial-plan.md` and `task-4-persist-result.md` found by a
  search for the feed, the Radar and the status column.
- The export check and its tests, `tools/node-contents.ts`, the setup notes,
  the improvements register, the nodes `Manual Episode` and `Fetch Transcript`
  of `workflows/sf-analyze-episode.json`.
- `n8n-nodes-base` 3.6.6, extracted from the public package into a scratch
  directory and read only: the nodes XML, RSS Read with its request function,
  Split Out, Sort, Limit, Schedule Trigger, Edit Fields (version 2 of the
  node, which the type versions 3.x use), HTTP Request (description of
  version 3), Execute Workflow.
- `n8n-workflow` 3.6.2, the same way: `sanitizeXmlName`.
- n8n documentation, read on 2026-12-27 through a fetch agent: "Control
  concurrency" (self-hosted) and "Understand concurrency" (Cloud).
- The public feed, downloaded twice into a scratch directory (2026-12-22 and
  2026-12-29).

### Key Decisions

- **The three planned nodes read the feed, not RSS Read.** The briefing led
  with the node RSS Read, which replaces `Fetch Feed`, `Parse Feed` and
  `Split Episodes` and keeps about 4 MB of node output per run instead of
  about 14 MB. It hands on only the first of several elements with the same
  name: its option **Custom Fields** takes plain names, and the library copies
  the first element of each (read in the node's request function, simulated
  with `rss-parser` 3.13.0 on the feed). Every episode with a transcript has
  two `podcast:transcript` elements. The JSON one comes first in all of them
  today; with the order reversed, a new episode would carry an empty
  transcript URL and be stored as `skipped_no_transcript` without a push or
  an error. Lutz chose the planned nodes. The reason is in the setup notes.
- **How the XML node represents the feed is settled, from the source and from
  a simulation on the real feed.** It calls `xml2js` with `mergeAttrs: true`
  and `explicitArray: false`; `sanitizeXmlName` renames only `__proto__`,
  `constructor` and `prototype`, so `podcast:transcript` keeps its name. On
  the feed: `title`, `pubDate` and `link` are strings, `guid` is
  `{ _, isPermaLink }`, `enclosure` is `{ url, type, length }`,
  `podcast:transcript` is a list of two objects `{ url, type }` or absent.
  This was the item the plan marked "Unverified".
- **`Map Episode` stays an Edit Fields node with six expressions, as
  planned.** Rejected: a Code node with a module, a test and an entry in the
  paste list. It would test the selection of the transcript in its three
  forms; the expressions were instead evaluated once against every item of
  the feed. Lutz asked how fetching and parsing work without code: the nodes
  carry the code, and the expressions are the only JavaScript of the
  workflow.
- **`guid` is `$json.guid._ ?? $json.guid`.** Edit Fields from version 3.2 on
  writes `null` for a value that is undefined (read in `validateEntry`), so
  `$json.guid._` alone would yield an empty key without an error if the feed
  dropped the attribute of `<guid>`.
- **`publishedAt` is `new Date($json.pubDate).toISOString()`.** The result is
  always UTC, and `Sort By Date` compares strings in lower case (read in the
  node), which orders ISO timestamps of one time zone by time. An unreadable
  date throws and fails the node. Rejected: Luxon's `fromRFC2822`, which
  yields `null` for an unreadable date and needs `toUTC()` to keep one time
  zone across daylight saving. Both forms agree on all items of the feed.
- **`transcriptUrl` first makes a list of what the XML node found,** with
  `[$json['podcast:transcript'] ?? []].flat()`, then takes the `url` of the
  element whose `type` is `application/json`, else an empty string. An
  expression field holds no comment, so the setup notes explain the form.
  Rejected: reading the field as a list without the wrapper, which fails the
  run on an episode with a single transcript element.
- **A test ties the field names of `Map Episode` to `Manual Episode`.** The
  six names exist in both exports. The plan expected no change to the export
  check; Lutz approved the addition. It compares names only and reads the
  JSON of `Manual Episode` as a fixed value. It is a function of its own
  because `findExportProblems` reads one export.
- **The workflow is not published and names no error workflow.** The task
  block asks for neither; Task 7 does both.
- **`Every Hour` keeps the defaults of an hourly rule:** every hour at
  minute 0.
- **The nodes were entered by pasting JSON onto the canvas, as in Task 5.**
  n8n gave the pasted nodes new ids and kept their parameters.
- **How the analyses will run, asked by Lutz during the briefing.** The
  design has no queue: the planning log records that the Radar starts each
  analysis without waiting and inserts the episode row first as the guard
  against a second start. The node Execute Workflow starts one execution per
  item in the mode **Run once for each item** and does not wait when **Wait
  For Sub-Workflow Completion** is off (read in the node). n8n's limit on
  concurrent executions and its queue apply to executions started by a
  trigger or a webhook and not to sub-workflow executions (n8n
  documentation). This is context for Task 7, not part of this task.
- Correction: user — the briefing showed XML shapes, expressions and
  decisions without saying where this task ends: that nothing is written to
  `sf_episodes` yet and who sets the status — the frame was in the planning
  log and left out — a second answer showed the whole Radar with the cut
  between Task 6 and Task 7 and the statuses with the nodes that write them —
  no check: a script cannot judge whether a briefing shows the whole flow.

### Review Focus

- **Behavior claims:**
  - A run of `SF Radar` hands on the five most recently published episodes,
    newest first, each with `guid`, `title`, `publishedAt` as an ISO timestamp
    in UTC, `episodeUrl`, `transcriptUrl` and `audioUrl`.
  - An episode without a JSON transcript carries an empty string as
    `transcriptUrl`, not `null`.
  - `npm test` fails when `Map Episode` hands on another set of field names
    than `Manual Episode` holds.
- **Plan deviations:**
  - "The export check covers the new export" → one comparison across two
    exports added, with three tests, so that a misspelled field name cannot
    reach a commit unnoticed.
  - Check "with the limit raised temporarily until the output includes an
    episode from before 2026-04-29, that episode's empty `transcriptUrl`" →
    limit 35: the 35th newest episode, from 2026-04-29, is the newest without
    a transcript. Older episodes partly have one (79 at the first download),
    so "before 2026-04-29" does not select an episode without a transcript.
  - Not in the plan: a run with `Sort By Date` set to ascending. The feed is
    already ordered by date, so a normal run does not show that the node
    sorts.
  - "the memory behavior on the full feed" → reported as fine, without a
    figure or a duration.
  - Fallback Code node → not needed.
  - Key Locations incomplete → added `test/support/workflow-export-check.ts`
    and `test/workflow-exports.test.ts`.
  - Key Discoveries outdated by two episodes: 506 items and 113 with a
    transcript at the time of the runs.
  - Size: 3 files in the briefing; 4 in the end, plus the improvements
    register and this log. The comparison became a function next to the
    other rules instead of code in the test file.
- **Assumptions / choices:**
  - The behavior of the nodes is read from `n8n-nodes-base` 3.6.6 and
    `n8n-workflow` 3.6.2. The version of the Cloud instance was not compared;
    the type versions in the export equal those of the pasted JSON.
  - The size of a run, about 14 MB of node output, is an estimate from the
    local simulation (feed text, parsed object and items of about 4.5 million
    characters each; the parsed tree took about 9 MB of heap). It was not
    measured on the instance.
  - That the hourly rule fires and that successful executions are not saved
    was not observed; the workflow is not published. The setting is in the
    export.
  - The label **Save successful production executions** in the setup notes
    was not confirmed by Lutz; the export shows the setting it stands for.
- **Scope notes:**
  - The export holds the settings `timeSavedMode`, `callerPolicy` and
    `availableInMCP`, which n8n added when the settings were saved.
  - The plan was not edited.
- **Read next:**
  - `workflows/sf-radar.json`, the node `Map Episode` — the six expressions
    are the logic of the workflow and have no automated test.
  - `test/support/workflow-export-check.ts`, `episodeFieldDifferences` — what
    it reads from each export, and that a missing node counts as a node
    without fields.
  - `docs/n8n-setup.md`, "Reading the feed" — the reason against RSS Read and
    the explanation of the transcript expression.

### Test Evidence

- `npm test` on the final code, with the final export in `workflows/`: `tsc`
  reported nothing; vitest: 6 files, 102 tests passed.
- `casefile check`: no checks.
- Manual executions in n8n Cloud by Lutz, reported on 2026-12-29, on the feed
  with 506 items. Between the briefing and the runs two episodes were
  published.
  - Run 1, `Newest Episodes` with limit 5, output pasted as JSON: five items
    from "Outpost (SF 171)", 2026-12-24, to "Stay Forever Spielt: Elvira
    (Megacut)", 2026-12-03, each with six non-empty fields. Identical, field
    by field and in order, to what the pasted nodes yield on the feed
    downloaded the same day.
  - Run 2, limit 35, output pasted as JSON: 35 items, identical to the local
    result in the same way. Item 35, "Seven Cities of Gold (SF 163)",
    2026-04-29, holds an empty string as `transcriptUrl`; items 1 to 34 hold
    a URL that ends in `.json`. Two episodes of 2026-08-30, three minutes
    apart, are in the order of their times.
  - Run 3, `Sort By Date` ascending, seen in a screenshot: five items from
    "Baphomets Fluch (SF 1 REMAKE)", 2011-08-28, to "Syndicate! (SF 4)",
    2011-10-26, all with an empty `transcriptUrl`. GUIDs, URLs and times
    equal the local result as far as read from the image.
  - Run 4, the normal run repeated: reported as fine. Not reported: the
    number of repetitions, durations, and the item counts at the nodes.
- Export, checked with `findExportProblems` and `episodeFieldDifferences`
  before it was copied, 5,458 bytes: no problem and no difference. `pinData`
  is `{}`, `active` is false, `saveDataSuccessExecution` is `none`. Seven
  nodes in one chain; their parameters and connections are identical to the
  pasted JSON, so the limit is 5 and the order descending again. `Fetch Feed`
  has `retryOnFail`. No string of the form of a key.
- Temporary probes, all outside the repository or held in memory:
  - The XML node's parser options applied to the feed of 2026-12-22 (504
    items): the shapes named under Key Decisions; 504 distinct GUIDs; no
    duplicate publication time; the order of the feed equals the order by
    date; the JSON transcript first in all 111 pairs.
  - The expressions of the pasted JSON evaluated as JavaScript on every item
    of both downloads, followed by the comparison of the Sort node and the
    limit: no `null`, and the results that the runs were compared with.
  - RSS Read simulated with `rss-parser` and the custom field
    `podcast:transcript`: one object per episode with the JSON element only.
  - `episodeFieldDifferences` on the real exports with the field
    `transcriptUrl` renamed to `transcriptURL` in a copy held in memory: both
    messages. No file was changed for it.
- Outside the repository, in a scratch directory: the n8n packages and the
  two feed downloads, the script that generated the JSON to paste, the
  scripts that simulated the nodes and compared the reported runs, and the
  script that checked the downloaded export.

### Acceptance Coverage

- **T6-AC-01** — partial — manual execution, run 1: the five most recently
  published episodes, newest first; run 3: the five oldest with the order
  reversed, which shows that `Sort By Date` orders by `publishedAt`. Manual by
  design; the agent cannot reach the instance. Gap: the feed is itself
  ordered by date, so no run had an input whose position and date disagree.
- **T6-AC-02** — partial — manual execution, runs 1 and 2: the six fields on
  every item, `publishedAt` as ISO timestamp, and an empty `transcriptUrl` on
  the one episode without a JSON transcript. Automated for the names only:
  `test/workflow-exports.test.ts`, "hand on the same episode fields from the
  Radar as the analysis holds for a run on demand".
- **T6-AC-03** — partial — manual execution: every run read the full feed
  and completed, and Lutz reported the repeated run as fine. Gap: no memory
  figure and no duration from the instance.

### Open Issues

- `SF Radar` is not published and names no error workflow (→ Task 7).
- A first run on an empty `sf_episodes` hands on five unseen episodes at
  once; with a start per episode that does not wait, five analyses run at the
  same time (→ Task 7).
- Promoted: the expressions of `Map Episode` have no automated test (→
  improvements register).
- Promoted: unverified whether a new episode appears in the feed before its
  transcript elements do (→ improvements register).
- Not added to the register: the export check does not cover the limit, the
  sort order, Retry On Fail or the setting for saved executions; the entry
  from task 2 about node settings covers it.

### Context for Next Task

- `SF Radar` ends in `Newest Episodes`, which hands on five items with
  `guid`, `title`, `publishedAt`, `episodeUrl`, `transcriptUrl` and
  `audioUrl`, all strings. `transcriptUrl` is an empty string for an episode
  without a JSON transcript. `publishedAt` has the form
  `2026-12-24T06:00:00.000Z`; `Manual Episode` writes the same time without
  the milliseconds.
- `episodeFieldDifferences` compares the fields of `Map Episode` with the
  JSON of `Manual Episode`. A further statement of the six fields, such as
  the inputs of a trigger that the Radar calls, is not tied to them.
- The first three nodes hold the whole feed, 4.8 MB as text. Opening their
  output in the editor loads it into the browser.
- The export has `saveDataSuccessExecution: none`. Saving the workflow
  settings again keeps what is set there.
- n8n facts found here: a pasted node gets a new id; the XML node reads the
  field `data`, which is where the HTTP Request node puts a text response;
  Split Out puts the fields of each list element at the top level of its
  item; Edit Fields writes `null` for an undefined value.
- For the hand-over: Execute Workflow waits by default; the option **Wait For
  Sub-Workflow Completion** turns that off, and the mode **Run once for each
  item** starts one execution per item. n8n's concurrency limit does not
  apply to executions started that way.
- At the time of the runs the five newest episodes all had a transcript. The
  newest without one was the 35th.
- Lutz reads a briefing against his picture of the whole product. Show where
  a task sits in the flow and what happens to its output before the details.

### Git State

`git diff --stat`, taken before this log and the register entries were
written:

```
 docs/n8n-setup.md                     | 42 ++++++++++++++++++++++++++++--
 test/support/workflow-export-check.ts | 27 +++++++++++++++++++
 test/workflow-exports.test.ts         | 49 ++++++++++++++++++++++++++++++++++-
 3 files changed, 115 insertions(+), 3 deletions(-)
```

`git status --short`; placeholder entries created by the agent's sandbox are
left out:

```
 M docs/n8n-setup.md
 M test/support/workflow-export-check.ts
 M test/workflow-exports.test.ts
?? workflows/sf-radar.json
```

### Sessions

- claude-code 08ee7828-6f92-45ca-b596-366390ef7daa (2026-12-29) — transcript: ~/.claude/projects/-home-lutz-projects-sf-research-companion-n8n/08ee7828-6f92-45ca-b596-366390ef7daa.jsonl
