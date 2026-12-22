# Task 5 — Send Pushover notifications

### Task

`SF Analyze Episode` now pushes one Pushover message when an analysis kept at
least one finding, the new workflow `SF Error Handler` pushes one message for
an error event, and the export check reports a Pushover node that does not read
its user key from a variable.

### Status

DONE. Independent review has not been performed. T5-AC-01 to T5-AC-03 are
covered by manual executions in n8n, as the plan provides; the added rule of
the export check is covered by automated tests. That a failing automatic
execution starts the handler was not observed in this task; the plan assigns
it to XC-01.

### Runtime model

One run from `Save Episode` on, and the second workflow. Everything in front of
`Save Episode` is unchanged from the Task 4 log.

```mermaid
sequenceDiagram
    participant V as Verify Evidence
    participant E as Save Episode
    participant H as Has Findings
    participant N as Notify Findings
    participant P as Pushover API
    participant X as n8n
    participant O as On Error
    participant R as Notify Error

    E->>H: one item, the stored episode row
    H->>V: $('Verify Evidence').first().json.keptCount
    alt keptCount greater than 0
        H->>N: true output
        N->>V: keptCount, episodeTitle, findings
        N->>P: token from the credential, user from $vars.PUSHOVER_USER_KEY, title, message
    else keptCount is 0
        Note over H: the false output is not connected, the run ends
    end
    Note over X,R: workflow SF Error Handler, published
    X->>O: error event when an automatic execution fails in a workflow that names the handler
    O->>R: { execution: { lastNodeExecuted, error.message, url }, workflow: { name } }
    R->>P: token, user, title, message, url, url_title
    Note over X: a failing manual execution starts no error workflow
```

### Files Modified

- `test/support/workflow-export-check.ts` (modified) — reports a Pushover node
  whose field **User Key** holds anything but one variable of the instance.
- `test/workflow-exports.test.ts` (modified) — three cases for that rule.
- `workflows/sf-analyze-episode.json` (modified) — exported by Lutz, now with
  `Has Findings` and `Notify Findings` and with `SF Error Handler` as error
  workflow in the settings; 18 nodes.
- `workflows/sf-error-handler.json` (new) — exported by Lutz: `On Error` and
  `Notify Error`; published.
- `docs/n8n-setup.md` (modified) — the sections "Pushover notifications" and
  "Error workflow", and the new case of the export check.
- `docs/improvements.md` (modified) — four entries from this task.

### Files Read (Context Only)

- `docs/work/n8n-port/plan.md` — preamble and Task 5 block.
- `docs/work/n8n-port/task-log/task-4-persist-result.md`, and single lines of
  `docs-initial-plan.md` found by a search for Pushover and the error workflow.
- The repository's tools, the export check and its tests, the setup notes, the
  improvements register, the findings schema, `nodes/split-findings.ts`, the
  types of `nodes/verify-evidence.ts` and the export of Task 4.
- `n8n-nodes-base` 3.6.6, downloaded from the public registry into a scratch
  directory and read only: the Pushover node with its request function and its
  credential, the Error Trigger, the credential Custom Auth and the part of the
  HTTP Request node that applies it, the definitions of the If node.
- `n8n-workflow` 3.6.2, the same way: the comparison of filter conditions.
- n8n documentation, read on 2026-12-22: the Error Trigger node, error
  handling, custom variables.
- Pushover API documentation, read on 2026-12-22.

### Key Decisions

- **The user key is a variable of the instance, and the Pushover node stays.**
  The plan put the application token and the user key into the credential. The
  credential Pushover API holds the token only; the user key is the node field
  **User Key** and an export contains it. Pushover's documentation calls the
  user key private. Both nodes read it with `{{ $vars.PUSHOVER_USER_KEY }}`.
  The briefing recommended two HTTP Request nodes with a credential of the
  type Custom Auth that carries both values. Lutz asked for the native node
  and chose it after the instance offered the dialog for a new variable.
  Rejected as well: a fixed key that is removed from the file before every
  commit, and committing the key.
- **Variables need the Pro or the Enterprise plan of n8n Cloud** (n8n
  documentation). Lutz accepted that; the setup notes name it and the
  improvements register holds the consequence.
- **The export check accepts one form of the field only:** expression mode
  with one variable and nothing else. An expression that holds a key next to
  the variable is reported like a fixed value. The message names the node and
  never the content of the field.
- **The variable has the scope Personal,** the project that holds both
  workflows and the data tables.
- **Both messages are expressions in the Pushover nodes, as planned.**
  Rejected: a Code node that builds the message, with a module and a test
  (one more node, three more files). It would test the limit of three
  questions and the cut; for one line of formatting it was judged larger than
  the requirement.
- **The title carries the count and the episode title, the message the
  questions.** `Notify Findings` takes the first three findings in transcript
  order, puts the time label in front of each question and separates them by
  an empty line. The title is cut to 250 characters and the message to 1,024,
  the limits in Pushover's documentation. The cut is the last step: a first
  question longer than the limit displaces the others.
- **The cut counts UTF-16 units** and Pushover counts characters, so the cut
  is never above the limit.
- **`Notify Error` sends the execution link as Pushover's supplementary URL**
  with the title "Open execution", not inside the message. Title and message
  are cut like those of `Notify Findings`.
- **Priority is Normal Priority in both nodes.** The node's default is Lowest
  Priority, which Pushover delivers without a notification.
- **`Has Findings` reads `keptCount` of `Verify Evidence` by name, as
  planned,** not `findingsCount` of the row that `Save Episode` hands on. The
  message reads the same result.
- **The false output of `Has Findings` is not connected.** A run without
  findings ends there.
- **`SF Error Handler` is published.** The plan does not say so; n8n's
  documentation requires it for a workflow with an Error Trigger.
- **The handler was checked without pinned data.** The Error Trigger hands on
  an example event when its workflow is executed manually (read in the
  package source), so no pin had to be set or removed.
- **A Pushover application of its own, no delivery group.** Lutz asked whether
  the user key is enough. A push needs the token of an application and the key
  of a user or a group; a group key is for several recipients. The new
  application keeps the pushes of this project under their own name and
  counter.
- **The nodes were entered by pasting JSON onto the canvas.** Lutz asked
  whether that JSON belongs in the repository. It does not: for node settings
  n8n is the source and the export is the record; a second copy would need a
  check that ties it to the export. Code, prompts and schema go the other way,
  from the repository into n8n.
- **Error events of a failing trigger node are not handled.** n8n's
  documentation describes them with `trigger` in place of `execution`. No
  workflow has a trigger that can fail yet; the case is in the improvements
  register.

### Review Focus

- **Behavior claims:**
  - A run of `SF Analyze Episode` that keeps at least one finding sends one
    push with the count, the episode title and at most three questions with
    their time labels; title and message stay within 250 and 1,024 characters.
  - A run that keeps no finding sends no push.
  - `npm test` fails when an exported Pushover node holds its user key as
    anything but one variable.
- **Plan deviations:**
  - "Create a Pushover credential (application token and user key)" → the
    credential holds the token, a variable holds the user key, because the
    credential type has no field for the user key.
  - "The export check covers the new export without changes to it" → one rule
    added for Pushover nodes, with three tests, so that a typed key cannot
    reach a commit unnoticed.
  - `SF Error Handler` "executed with a sample error event pinned on
    `On Error`" → executed without a pin; the Error Trigger supplies the same
    kind of event.
  - Not in the plan: publishing `SF Error Handler`; Priority set to Normal
    Priority; the title and the supplementary URL as fields of their own.
  - Order of the checks: on demand, long question, empty list → the same,
    followed by a fourth run that restores the tables.
  - Key Locations incomplete → added `test/support/workflow-export-check.ts`
    and `test/workflow-exports.test.ts`.
  - Size: 3 files in the first briefing, 5 after the choice of the variable; 5
    in the end, plus the improvements register and this log.
- **Assumptions / choices:**
  - The behavior of the Pushover node, the Error Trigger and the If node is
    read from `n8n-nodes-base` 3.6.6 and `n8n-workflow` 3.6.2. The version of
    the Cloud instance was not compared; the node versions in both exports
    equal the defaults of that package.
  - That an error workflow must be published and does not run for a manual
    execution is taken from n8n's documentation and was not tried.
  - Whether Pushover rejects or shortens a message above its limit was not
    tried. The evidence for the cut is the expression in the export and the
    place where the text of the second run ended.
  - What `$vars.PUSHOVER_USER_KEY` yields on a plan without variables was not
    tried.
- **Scope notes:**
  - The export of `SF Analyze Episode` holds three settings that n8n added when
    the settings were saved: `timeSavedMode`, `callerPolicy` and
    `availableInMCP`.
  - `settings.errorWorkflow` holds the id of `SF Error Handler` on Lutz's
    instance.
  - The plan was not edited.
- **Read next:**
  - `workflows/sf-analyze-episode.json`, the node `Notify Findings` — the two
    expressions are the whole logic of the push and have no automated test.
  - `test/support/workflow-export-check.ts`, `userKeysOutsideVariables` — the
    one accepted form of the field, and that the message does not print it.
  - `workflows/sf-error-handler.json`, the node `Notify Error` — it reads
    `execution` without a guard for an event that lacks it.

### Test Evidence

- `npm test` on the final code, with both final exports in `workflows/`: `tsc`
  reported nothing; vitest: 6 files, 99 tests passed.
- `casefile check`: no checks.
- Manual executions in n8n Cloud by Lutz on 2026-12-22, example episode. He
  reported the pushes in words, partly by voice; no transcript text is
  recorded here.
  - `SF Error Handler`, **Execute workflow** without a pin: one push on the
    phone from the application "SF Research Companion", received 12:17. Title
    "Failed: Example Workflow", text "Node With Error: Example Error Message",
    below it the link "Open execution". The workflow was published afterwards.
  - Run 1, the model called: one push with the title "Findings: 8 –" followed
    by the episode title, and three time labels with three questions.
  - Run 2, output of `Extract Findings` pinned and the first question replaced
    by a synthetic text of 1,487 characters, a sentence of 62 characters
    repeated: one push with one time label and one question that ends with "Is
    this synthetic question". With a time label of five characters and a space,
    1,018 characters remain for the question: 16 repetitions and 26
    characters, the length of that ending.
  - Run 3, the pinned output edited to an empty findings list, seen in a
    screenshot of the canvas: `Clear Findings` handed on 8 items to each
    branch, `Split Findings` nothing, `Insert Finding` did not run,
    `Save Episode` 1 item, `Has Findings` 1 item on the false output,
    `Notify Findings` did not run.
  - Run 4, the original output back in the pin: done. Not reported: whether
    the push arrived and whether the pin was still set; Lutz noted that a run
    without the pin calls the model again.
  - Not clarified: a message "with something about a version" that Lutz
    mentioned after publishing; the push itself had the expected content.
- Exports, checked with `findExportProblems` before anything was copied:
  - `SF Analyze Episode`, 41,894 bytes: no problem. `pinData` is `{}`, no
    string of the form of a Pushover key or an OpenAI key, 18 nodes, the 16
    earlier nodes identical to the export of Task 4, the parameters of
    `Has Findings` and `Notify Findings` identical to the pasted JSON,
    `Save Episode` connected to `Has Findings` and its first output to
    `Notify Findings`.
  - `SF Error Handler`, 1,643 bytes: no problem. `pinData` is `{}`, no such
    string, 2 nodes with the parameters of the pasted JSON, `active` is true.
    Its `id` equals `settings.errorWorkflow` of the other export.
- Temporary probes, all removed or outside the repository:
  - Two mutations of the new rule: accepting every expression failed "reports
    a Pushover node whose expression holds a user key next to the variable";
    another node type failed that test and "reports a Pushover node that holds
    its user key as a fixed value". The file was compared with a saved copy
    afterwards and the tests ran green.
  - Before the n8n work: the export of Task 4 with the two nodes to paste
    added passed the export check. The expressions were evaluated as
    JavaScript on synthetic results: 8 findings gave three questions, one
    finding one, a question of 3,000 characters a message of 1,024, a title of
    400 characters a title of 250, an error message of 5,000 characters a
    message of 1,024.
- Outside the repository, in a scratch directory: the two n8n packages and the
  documentation pages named under Files Read, the script that generated the
  JSON to paste, the script that evaluated it, the script that checked a
  downloaded export, and the synthetic long question.

### Acceptance Coverage

- **T5-AC-01** — partial — manual execution, run 1: one push with the count 8,
  the episode title and three questions with their time labels; run 2: the
  text ended where a cut at 1,024 characters ends. Manual by design; the agent
  cannot reach the instance. Gap: the length was concluded from the end of the
  text, not counted.
- **T5-AC-02** — partial — manual execution, run 3: `Has Findings` handed its
  item to the false output and `Notify Findings` did not run.
- **T5-AC-03** — partial — manual execution of `SF Error Handler`: one push
  naming the workflow, the failing node and the error message, with the
  execution link. Gap: the event was the example event of the Error Trigger,
  not one of a failed execution.

### Open Issues

- Not observed: a failing automatic execution of `SF Analyze Episode` starts
  `SF Error Handler`; the workflow has a manual trigger only (→ XC-01).
- Promoted: `Notify Error` fails on the event of a failing trigger node, which
  carries no `execution` (→ improvements register).
- Promoted: the user key depends on a plan with variables, and nothing reports
  a push that fails for the lack of it (→ improvements register).
- Promoted: the texts of both pushes have no automated test (→ improvements
  register).
- Promoted: a rejected push fails an execution whose episode is already stored
  as `done` (→ improvements register).
- Not added to the register: the export check does not cover Priority, the
  error workflow setting or that the handler is published; the entry from task
  2 about node settings covers it.

### Context for Next Task

- `SF Analyze Episode` continues behind `Save Episode` with `Has Findings` and,
  on its true output, `Notify Findings`. The false output is open. 18 nodes.
- `Notify Findings` hands on Pushover's answer, one item per push (read in the
  node's source; the output was not reported).
- `SF Error Handler` is `On Error` → `Notify Error`. A workflow uses it by
  naming it under **Error Workflow** in its settings; the export then holds
  the handler's id on this instance. n8n starts it for automatic executions
  only, and only while it is published.
- A further Pushover node needs `{{ $vars.PUSHOVER_USER_KEY }}` in **User
  Key**, the credential "Pushover account" and Priority set by hand; the
  export check enforces the first of the three.
- The example event of the Error Trigger names the workflow "Example
  Workflow" and the node "Node With Error". An event of a failing trigger node
  has another shape, which `Notify Error` does not handle.
- n8n facts found here: a variable is created on the tab **Variables** of the
  overview with a scope; saving the workflow settings adds settings to the
  export that were absent before; a published workflow exports `active: true`;
  a pasted node keeps its parameters unchanged.
- A manual run without a pin on `Extract Findings` calls the model and
  replaces the findings of the episode.
- The state of the tables after the checks: the example episode holds the
  findings of the last run, whose count was not reported.
- Lutz often reports results by voice; names of nodes and fields can arrive
  misheard.

### Git State

`git diff --stat`, taken before this log and the register entries were
written:

```
 docs/n8n-setup.md                     | 47 ++++++++++++++++++-
 test/support/workflow-export-check.ts | 18 ++++++++
 test/workflow-exports.test.ts         | 30 ++++++++++++
 workflows/sf-analyze-episode.json     | 87 ++++++++++++++++++++++++++++++++++-
 4 files changed, 178 insertions(+), 4 deletions(-)
```

`git status --short`; placeholder entries created by the agent's sandbox are
left out:

```
 M docs/n8n-setup.md
 M test/support/workflow-export-check.ts
 M test/workflow-exports.test.ts
 M workflows/sf-analyze-episode.json
?? workflows/sf-error-handler.json
```

### Sessions

- claude-code bafcd8a4-b7f9-4be8-82f8-6e8965496c19 (2026-12-22) — transcript: ~/.claude/projects/-home-lutz-projects-sf-research-companion-n8n/bafcd8a4-b7f9-4be8-82f8-6e8965496c19.jsonl
