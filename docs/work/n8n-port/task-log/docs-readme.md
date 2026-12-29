# docs-readme — README and screenshots

### Task

Wrote `README.md` as the entry page of the repository from notes that Lutz
dictated, and filed six screenshots of the workflows, the data tables and the
pushes, four of them also cropped for the page.

### Status

DONE. Independent review has not been performed. Lutz has read the first
draft and a voice check; he has not yet read the final text with the section
on what was learned about n8n. Unplanned work (fix lane), so there are no
acceptance criteria.

### Root Cause

Not a bug. The repository had no entry point for outside readers (improvements
register, from task 1), and it is read as a work sample. The README has one
job there: to back a screenshot of the workflows as evidence of hands-on work
with n8n.

### Files Modified

- `README.md` (new) — purpose, predecessor, how the three workflows work, how
  they were built, an index of the task logs, what was learned about n8n, and
  what the repository holds.
- `docs/screenshots/01-sf-radar.png`,
  `docs/screenshots/02-sf-analyze-episode.png`,
  `docs/screenshots/03-sf-error-handler.png`,
  `docs/screenshots/04-data-table-sf-episodes.png`,
  `docs/screenshots/05-data-table-sf-findings.png`,
  `docs/screenshots/06-pushover-findings.png` (new) — the screenshots as Lutz
  took them on 2026-12-29, numbered along the data flow.
- `docs/screenshots/cropped/sf-radar.png`,
  `docs/screenshots/cropped/sf-analyze-episode.png`,
  `docs/screenshots/cropped/data-table-sf-findings.png`,
  `docs/screenshots/cropped/pushover-findings.png` (new) — the four crops that
  the README shows.
- `docs/improvements.md` (modified) — the entry about the missing README is
  resolved; four entries added.
- `docs/work/n8n-port/task-log/docs-readme.md` (new) — this log.

### Files Read (Context Only)

- `docs/n8n-setup.md`, `docs/specs/sf-research-companion-n8n.md`,
  `docs/work/n8n-port/plan.md` — what the workflows do and how the work was
  divided.
- `docs/work/n8n-port/task-log/task-1-prepare-transcript.md` to
  `task-7-hand-over-episodes.md` — the source of every number and every n8n
  fact in the README.
- `workflows/sf-analyze-episode.json`, `workflows/sf-error-handler.json`,
  `workflows/sf-radar.json` — the priority of both Pushover nodes and the mode
  of `Start Analysis`.
- `tools/node-contents.ts`, `test/workflow-exports.test.ts`, `package.json` —
  what the export check covers.
- Outside the repository: two articles by Lutz on dev.to, linked in the
  README, as the reference for his English voice and for facts about the
  predecessor; the public text of a job posting and of its application form.

### Key Decisions

- **Stem `docs`, not `fix`.** Nothing was broken; the work adds documentation.
- **The README follows the outline that Lutz dictated:** what the workflow is
  for, where it comes from, how it works, how it was built. Added without
  being dictated: the quote check in "How it works", the numbers of the first
  run, the section "What is in the repository".
- **The voice reference is his two published articles.** The first draft read
  like the setup notes. The second takes sentences and words from the
  articles: "open questions" and "timestamp" in the prose, "findings" only in
  the names of tables and tasks.
- **The paragraph on how the nodes were entered names both ways.** The nodes
  of tasks 1 to 3 were created by hand. Those of tasks 4 to 7 were pasted
  onto the canvas as JSON that the agent had prepared, and connected by hand.
  No API and no MCP server reached the instance.
- **Originals and crops are both kept.** The page needs crops. The originals
  show the editor frame with the name of the workflow and of the instance,
  and one of them may be needed as an upload. Rejected: cropping in place.
- **The README shows four of the six screenshots.** The canvas of
  `SF Error Handler` has two nodes, and `sf_findings` carries the result
  better than `sf_episodes`.
- **Each point under "What I learned about n8n" says where it comes from:**
  seen in a run, read in n8n's source, or taken from n8n's documentation. The
  point about the code runner uses the case that task 3 records, `$` under
  another parameter name. A first wording, a node name that is not written
  out in the call, was wrong: the export check reports such a call.
- **The count of dropped quotes stands next to the manual test of task 3.**
  That the first run dropped none of 65 quotes reads, alone, as if the check
  did nothing.
- **The README does not link the instance.** It is a trial and will be
  deleted.
- Declined finding: review feedback that Lutz pasted — list "saving a pasted
  node drops parameters that hold the default" among the things learned —
  nothing new for a reader at n8n.
- Correction: user — the first assessment measured the planned README
  against the requirements of a job posting and advised against "built by
  hand" as its message — the README only has to back a screenshot as evidence
  of hands-on work — the statement about building by hand is its message —
  no check: a script cannot tell what a text is for.
- Correction: own check, prompted by review feedback that Lutz pasted — the
  README said that every node was put together by hand, while the logs of
  tasks 4 to 7 record nodes pasted as JSON — Lutz had dictated "relatively
  manual", and the draft dropped the hedge without reading the logs — the
  paragraph names both ways — no check: a script cannot compare a sentence
  about how the work was done with the logs.
- Correction: review feedback that Lutz pasted — the README said what was
  built but not what was learned about n8n, gave the export check one
  sentence, and left out that the first run dropped no quote — all three
  added — no check: a script cannot judge what a page leaves out.

### Review Focus

- **Behavior claims:**
  - Every link and image path of the README resolves: 18 targets, 3 external,
    15 in the repository.
  - Every number in the README is in a task log or a screenshot: five
    episodes, 65 questions, four pushes, no dropped quote, five executions
    started in the same second.
  - The README states how the nodes were entered as the logs of tasks 4 to 7
    record it.
- **Plan deviations:** No plan (fix lane).
- **Assumptions / choices:**
  - "I had edited the model's output by hand": task 3 records a manual run by
    Lutz with edited output, not who edited it.
  - The default priority of the Pushover node is stated without a source; no
    log says whether a silent push was seen.
  - "That version runs on my Raspberry Pi" follows the dictation; the article
    about the predecessor says home server.
  - Dictated words were read by sound, among them "RollerCoaster Tycoon" for
    a phrase that the transcription rendered as a file name.
- **Scope notes:**
  - No code, workflow export or setup note changed.
  - The log of task 7 says that the arrival of the pushes was not reported.
    The Pushover screenshot now shows four. That log was not changed.
  - Milestone N4 of the spec also asks for a text on what n8n Cloud does not
    allow. The README has no such section.
- **Read next:**
  - `README.md`, "How it was built", third paragraph, next to "The nodes were
    entered by pasting JSON onto the canvas" in the logs of tasks 4 to 6: the
    statement that carries the page.
  - `README.md`, "What I learned about n8n", next to the Key Decisions of
    tasks 3, 5 and 6: each point and its source.
  - `docs/screenshots/cropped/sf-analyze-episode.png`: whether the labels are
    readable at the width of the page.

### Test Evidence

- `npm test` on the final state: 6 test files, 104 tests passed. The change
  touches no code; the run shows that nothing else changed.
- `casefile check`: no checks.
- Links: a throwaway script read every link and image path from `README.md`
  and tested the 15 paths in the repository: none missing. The script was not
  kept.
- Crops: each of the four was opened after cutting. The canvas of
  `SF Analyze Episode` is shown without the two `Create` nodes, which hang on
  no trigger and lie far below the flow.
- Facts compared with the logs: the counts of the first run and the start
  time of its five executions (task 7), the test with one replaced word in a
  quote (task 3), the one-line field (task 2), RSS Read (task 6), the
  priority (task 5 and both exports, value 0), the mode of `Start Analysis`
  (export of `SF Radar`: once per item, without waiting).
- Voice: both articles were read in full before the second draft.
- Temporary probes: the downloads of the posting and of the articles went to
  the temporary directory of the session, outside the repository. Nothing of
  them is in the tree.

### Open Issues

- Promoted: the canvas screenshots were taken zoomed out and their labels are
  small on the page (→ improvements register).
- Promoted: the label "DRINGLICH" on pushes of priority 0 is unexplained
  (→ improvements register).
- Promoted: two statements of the README go beyond the logs (→ improvements
  register).
- Promoted: nothing checks the links of the README (→ improvements register).

### Context for Next Task

- The repository has no remote. The relative links of the README work once it
  is published.
- The trial instance showed 6 days left on 2026-12-29. Screenshots that need
  it have to be taken before it is deleted; the file names can stay.
- The originals in `docs/screenshots/` show the address of the instance and
  the name of the account.
- Real transcript text is still in no file. The screenshots show questions
  and quotes, which Lutz allows for screenshots.

### Git State

`git diff --stat`, taken before this log was written:

```
 docs/improvements.md | 6 +++++-
 1 file changed, 5 insertions(+), 1 deletion(-)
```

`git status --short`; placeholder entries created by the agent's sandbox are
left out:

```
 M docs/improvements.md
?? README.md
?? docs/screenshots/
```

### Sessions

- claude-code c3b32317-e4ec-4ba7-b383-562c7db045ef (2026-12-29) — transcript: ~/.claude/projects/-home-lutz-projects-sf-research-companion-n8n/c3b32317-e4ec-4ba7-b383-562c7db045ef.jsonl
