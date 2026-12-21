# Task 1 — Prepare the transcript of one episode

### Task

Set up the repository for TypeScript with vitest, wrote the Code node
`Prepare Transcript` with its tests and the export check, and built the
workflow `SF Analyze Episode` in n8n up to that node.

### Status

DONE. Independent review has not been performed. All six acceptance criteria
are covered; T1-AC-06 by a manual execution in n8n, as the plan provides.

### Runtime model

How the code of a Code node travels from the repository into n8n and back
under the check. Every later Code node follows the same path.

```mermaid
sequenceDiagram
    participant M as nodes/*.ts (module)
    participant B as build/nodes/*.js
    participant G as tools/node-code.ts
    participant L as Lutz
    participant N as n8n Code node
    participant W as workflows/*.json
    participant C as export check (npm test)

    M->>B: npm run build (tsc, types removed)
    B->>G: read compiled module
    G->>L: node code: default export becomes runNode, plus "return runNode($input);"
    L->>N: paste from clipboard (npm run copy:<node>)
    N->>W: Download, saved into the repository
    W->>C: parameters.jsCode of each Code node
    G->>C: node code generated again
    C-->>L: fails when the two differ or pinData is not empty
```

vitest's global setup runs the build before every test run, so the check
never compares against a stale build.

### Files Modified

- `.gitignore` (new) — ignores `node_modules/`, `build/`, `.idea/`.
- `.npmrc` (new) — pins the public npm registry for this project.
- `package.json`, `package-lock.json` (new) — TypeScript 7, vitest 4,
  `@types/node` 22; scripts `build`, `test`, `node-code`,
  `copy:prepare-transcript`.
- `tsconfig.json` (new) — strict type check over nodes, tools and tests, no
  emit.
- `tsconfig.build.json` (new) — compiles `nodes/` to `build/nodes/` without
  Node.js types.
- `vitest.config.ts` (new) — registers the build as global setup.
- `nodes/prepare-transcript.ts` (new) — the Code node's module.
- `tools/node-code.ts` (new) — generates the code to paste from a compiled
  module.
- `tools/print-node-code.ts` (new) — prints the generated code for a node name.
- `test/prepare-transcript.test.ts` (new) — contract tests and the
  generated-code test.
- `test/workflow-exports.test.ts` (new) — runs the export check over
  `workflows/` and over the synthetic exports.
- `test/support/build-nodes.ts` (new) — vitest global setup, runs
  `npm run build`.
- `test/support/run-node-code.ts` (new) — executes generated node code the way
  n8n does.
- `test/support/workflow-export-check.ts` (new) — `findExportProblems`.
- `testdata/transcripts/usable-entries.json`, `unusable-entries.json`,
  `no-usable-entry.json` (new) — synthetic transcripts in the published shape.
- `testdata/exports/code-differs.json`, `pinned-data.json` (new) — synthetic
  exports for the two failure cases.
- `workflows/sf-analyze-episode.json` (new) — exported by Lutz from n8n.
- `docs/n8n-setup.md` (new) — repository layout, Code node rules, export and
  import.
- `docs/improvements.md` (new) — register, one entry from this task.
- `docs/work/n8n-port/plan.md` (modified) — Task 1 amended for TypeScript,
  generated node code and the observed n8n behavior; one sentence in the
  preamble; file names in later tasks changed from `.js` to `.ts`; first
  bullet of Task 3 aligned.
- `docs/specs/sf-research-companion-n8n.md` (modified) — the two rules on Code
  nodes and their tests.

### Files Read (Context Only)

- `docs/work/n8n-port/task-log/docs-initial-plan.md`
- `docs/specs/sf-research-companion-n8n.md` — targeted: boundary requirement,
  workflow design, section 4.3 on Plan B, rules for code.
- In the predecessor `../sf-research-companion`: `src/lib/analysis/prompt.ts`
  (prompt line format), `src/lib/models.ts`, `src/lib/transcript/segments.ts`,
  `whisper.ts`, `process.ts` (common segment type and normalizer),
  `testdata/fixtures/m3/open-mech.segments.json`,
  `testdata/fixtures/m2/transcript.json`, `testdata/fixtures/README.md`.
- Type definitions of the npm package `n8n-workflow` 3.6.2
  (`dist/esm/interfaces.d.ts`), unpacked in a scratch directory.

### Key Decisions

- **TypeScript instead of plain JavaScript.** Lutz's decision. The types are
  enforced by `tsc` in `npm test`, and the input is typed honestly: an entry
  arrives as `FetchedEntry` with every field `unknown`, and only the type guard
  `isUsable` turns it into a `UsableEntry`. JSDoc typedefs in JavaScript were
  the first cut; nothing checked them. JSDoc with `checkJs` was not pursued.
- **A node is a module; the pasted code is generated.** n8n runs Code node
  code as a function body. Keeping that body as the source file made it an
  invalid module. The module's default export is the working function;
  `nodeCode` takes the compiled module, replaces `export default ` with
  `const runNode = `, and appends `return runNode($input);`.
- **Text replacement instead of a compiler plugin or bundler.** `tsc` has no
  supported hook for this, so either would add a dependency for one visible
  line. Revisit when a node has to import runtime code from another module.
- **A real build directory.** `typescript` 7.1.2 no longer offers
  `transpileModule` on its main entry, so the code is compiled by `tsc` into
  `build/nodes/`. Node's built-in type stripping was rejected: it leaves
  whitespace holes and prints an experimental warning.
- **How "the tested code is the code that runs" holds now.** The contract
  tests import the module. One test per node executes the generated code and
  compares it with the direct call. The export check compares `jsCode` with
  the generated code exactly, without tolerance for whitespace. The generated
  code ends without a newline, so clipboard and comparison text are the same.
- **No stale build.** vitest's global setup runs `npm run build`, which also
  covers tests started from the IDE. The build command exists once, as the npm
  script `build`.
- **Node modules cannot use Node.js APIs.** The build configuration loads no
  Node types, so `process`, `Buffer` or `fs` fail to compile. n8n Cloud offers
  none of them.
- **Own `NodeInput` interface instead of n8n's types.** `n8n-workflow` types
  `$input` as `ProxyInput`, but the package has 25 direct dependencies and
  types item data loosely. The node declares the one method it uses.
- **Generated code runs through `vm.runInThisContext`** with the wrapping
  async function written out in a template string.
- **Clipboard script per node.** `copy:prepare-transcript` builds, pipes the
  code into `wl-copy` and confirms. It takes no argument, so it runs from the
  IDE's script list. The build runs before the pipe, so a compile error stops
  the script before anything is copied. `node-code` prints to stdout for
  systems without `wl-copy`.
- **`Fetch Transcript` needs Response Format JSON.** The CDN serves the
  transcript as `application/octet-stream`; with autodetect the node hands on
  one item with a binary file. Fixing it in the node keeps the contract "one
  item per transcript entry" and the module unchanged.
- **`Manual Episode` uses the JSON mode** of Edit Fields. The output is the
  same one item with six string fields, and another episode is entered by
  pasting one object.
- **Fixtures stay synthetic.** Lutz asked whether real transcript text would
  be better. The function works on structure only, the cases that matter
  (missing text, non-numeric times) do not occur in the real transcript, and
  the published transcript is not licensed for redistribution. The real
  episode is verified in n8n and recorded as counts.
- **Contract details not fixed by the plan.** Text of whitespace only counts
  as no text. A speaker is a non-empty string, anything else becomes `null`.
  Times must be finite numbers; numeric strings are rejected. The prompt line
  uses raw seconds, as the predecessor's `prompt.ts` does.
- **`.npmrc` in the project.** The machine's global npm configuration points
  to another registry; without the file every later install would rewrite the
  lockfile.
- **`@types/node` 22** to match the minimum Node version in `engines`.
- **A Code node without a module fails the check with a file-not-found
  error** instead of a listed problem. Accepted: it still fails loudly.
- **The task was not split.** Wrapping up the repository part before the n8n
  part would have repeated what the planning correction ruled out: code
  written against assumed n8n data shapes.
- Correction: user — the briefing proposed `new AsyncFunction('$input', body)`
  for the test runner — that positional string arguments become parameter
  names and function body cannot be read at the call — replaced by
  `vm.runInThisContext` with the wrapper written out — no check: a readability
  judgment that a script cannot detect.
- Correction: user — the first implementation kept the node as a function-body
  file with a top-level `return` — not a valid module, the IDE reports an
  error, and tests could not import it — the node is a module and its code is
  generated — no check: the type check in `npm test` rejects a top-level
  `return` in a module.
- Correction: user — `npm run node-code` compiled inside the tool and only
  printed the code — the build step was invisible in `package.json` and
  copying stayed manual — `build` is an npm script called before printing, and
  `copy:prepare-transcript` copies to the clipboard — no check: a judgment
  about visibility that a script cannot detect.

### Review Focus

- **Behavior claims:**
  - For a transcript with N usable entries, `prepareTranscript` returns one
    item with N segments numbered 0 to N-1 and a prompt text of N lines
    `[#index start-end] [speaker] text`. Entries without text or numeric times
    are left out; with none left it throws.
  - `npm test` fails when an export in `workflows/` holds Code node code that
    differs from the generated code, or pinned data.
  - In n8n, an on-demand run for the example episode yields one item with
    1,367 segments and 1,367 prompt lines.
- **Plan deviations** (the task block was amended in place; this compares with
  the block as approved):
  - Plain JavaScript → TypeScript, strict, type check in `npm test` — Lutz's
    decision for enforced types.
  - Function-body file pasted unchanged → module plus generated node code — a
    body file is not a valid module.
  - Tests execute the file text → tests import the module, one test executes
    the generated code — follows from the previous point.
  - Key Locations incomplete → added `.npmrc`, `tsconfig.json`,
    `tsconfig.build.json`, `vitest.config.ts`, `tools/`,
    `test/support/build-nodes.ts`; file names end in `.ts`.
  - `Fetch Transcript` as plain GET → plus Response Format JSON — the CDN's
    content type.
  - `Manual Episode` with six mapped fields → one JSON object — easier to
    replace.
  - Size: 16 files accepted in the briefing, then 18 and about 20 with the two
    amendments; 23 new files and 2 modified ones in the end.
- **Assumptions / choices:**
  - Node 22.18 as the first version that runs `.ts` files without a flag is
    from memory. Only Node 25.5 was available to verify.
  - The agent did not execute `copy:prepare-transcript`, because it would have
    overwritten Lutz's clipboard. The pipeline was verified up to `wl-copy`,
    and the exported code equals the generated code.
  - `nodeCode` replaces the first occurrence of the string `export default `.
    A node module must hold it exactly once, as its default export.
  - The export check reads Code nodes and `pinData` only.
- **Scope notes:**
  - Plan edits outside the Task 1 block: one sentence in the preamble, the
    first bullet of Task 3, and `.js` → `.ts` in the file names of later
    tasks.
  - Spec: the two rules on Code nodes and their tests.
  - `.idea/` is ignored at Lutz's request.
- **Read next:**
  - `tools/node-code.ts`, `nodeCode` — the one-line rewrite the whole path
    depends on.
  - `nodes/prepare-transcript.ts`, `isUsable` and `speakerOf` — where
    unguaranteed input becomes typed data.
  - `test/support/workflow-export-check.ts`, `findExportProblems` — what the
    check does and does not look at.

### Test Evidence

- `npm test` on the final code, with the real export in `workflows/`: exit 0.
  `tsc` reported nothing; vitest: 2 files, 9 tests passed.
- `casefile check`: no checks.
- Lockfile: 95 `resolved` addresses, all on `https://registry.npmjs.org/`.
- Manual execution in n8n Cloud by Lutz on 2026-12-21, example episode from
  the plan:
  - `Fetch Transcript` with autodetect: 1 item, the six input fields plus a
    binary file of 220 kB with the mime type `application/octet-stream`.
  - `Fetch Transcript` with Response Format JSON: 1,367 items with the keys
    `speaker`, `start`, `end`, `text`.
  - `Prepare Transcript`: 1 item with `segments` and `promptText`. Expression
    previews in a temporary node: `segments.length` 1367,
    `promptText.split('\n').length` 1367. The temporary node was deleted
    before the export.
  - The trial counter showed 0 of 1,000 executions afterwards.
- Export `workflows/sf-analyze-episode.json`: five nodes (`Run On Demand`,
  `Manual Episode`, `Has Transcript`, `Fetch Transcript`,
  `Prepare Transcript`), `pinData` is `{}`, no credentials, `jsCode` of
  `Prepare Transcript` has 1,052 characters and is identical to the generated
  code.
- Temporary probes, all removed:
  - A copy of `testdata/exports/code-differs.json` in `workflows/`: `npm test`
    failed and named the file. Repeated after each restructuring.
  - `build/nodes/prepare-transcript.js` deleted, then `npx vitest run`: 9
    tests passed and the file was rebuilt.
  - `nodes/tmp-probe.ts` returning a string as a number: the build printed
    TS2322 and the command chain behind it wrote no output.
  - `nodes/tmp-probe.ts` using `process.env`: the build printed TS2591.
  - `node-code` without an argument: usage message, exit 1.
- Probes outside the repository, in a scratch directory: `tsc` 7.1.2 emits
  the module without types, with four-space indentation and without blank
  lines; `stripTypeScriptTypes` of Node 25.5 leaves whitespace in place of the
  types and prints an experimental warning; `n8n-workflow` 3.6.2 exports
  `ProxyInput` and `INodeExecutionData`.

### Acceptance Coverage

- **T1-AC-01** — passed — `test/prepare-transcript.test.ts`, "numbers the
  usable entries from 0 in input order and keeps their fields".
- **T1-AC-02** — passed — same file, "renders one prompt line per segment,
  without a speaker part when there is none".
- **T1-AC-03** — passed — same file, "leaves out entries without text or
  numeric times and keeps the numbering gapless" and "fails when no usable
  entry remains".
- **T1-AC-04** — passed — `test/workflow-exports.test.ts`, "reports a Code
  node whose code differs from the generated code".
- **T1-AC-05** — passed — same file, "reports pinned data".
- **T1-AC-06** — partial — manual execution in n8n, recorded above: 1,367
  segments and 1,367 prompt lines for 1,367 transcript entries. Manual by
  design; the agent cannot reach the instance.

### Open Issues

- Promoted: the repository has no README as an entry point for outside readers
  (→ improvements register).

### Context for Next Task

- Workflow so far: `Run On Demand` → `Manual Episode` → `Has Transcript`
  (true) → `Fetch Transcript` → `Prepare Transcript`. The false branch of
  `Has Transcript` is unconnected. The export holds an empty output connection
  on `Prepare Transcript`, left by the deleted temporary node.
- `Prepare Transcript` returns one item `{ segments, promptText }`. A segment
  is `{ index, start, end, speaker, text }` with `speaker` as string or
  `null`. The types `Segment` and `PreparedTranscript` are not exported yet;
  export or move them when another node needs them. `import type` disappears
  in the build.
- Adding a Code node: a module in `nodes/` named after the node in kebab case,
  default export taking `$input`; a `copy:<node>` script in `package.json`; a
  test that calls `runNodeCode('<Node Name>', $input)` and compares with the
  direct call.
- Rules for a node module: type-only imports, no Node.js API, the string
  `export default ` exactly once.
- Checks on other fixed values of an export, such as a model name, need an
  extension of `findExportProblems`.
- An HTTP Request node decides by the response's content type. A JSON file
  served as `application/octet-stream` needs Response Format JSON.
- The n8n Cloud trial was registered on 2026-12-21 and runs for 14 days.
- In the agent's sandbox the npm cache is read-only; installs need
  `--cache "$TMPDIR/npm-cache"`.
- Real transcript text exists in n8n's execution data only. It is not in the
  workflow export unless data is pinned.

### Git State

`git diff --stat`:

```
 docs/specs/sf-research-companion-n8n.md | 12 +++--
 docs/work/n8n-port/plan.md              | 87 +++++++++++++++++++--------------
 2 files changed, 58 insertions(+), 41 deletions(-)
```

`git status --short`, taken before this log and `docs/improvements.md` were
written; placeholder entries created by the agent's sandbox are left out:

```
 M docs/specs/sf-research-companion-n8n.md
 M docs/work/n8n-port/plan.md
?? .gitignore
?? .npmrc
?? docs/n8n-setup.md
?? nodes/
?? package-lock.json
?? package.json
?? test/
?? testdata/
?? tools/
?? tsconfig.build.json
?? tsconfig.json
?? vitest.config.ts
?? workflows/
```

### Sessions

- claude-code e9d9e230-21c6-4cbd-ba1a-11ee7c3c5b6f (2026-12-21) — transcript: ~/.claude/projects/-home-lutz-projects-sf-research-companion-n8n/e9d9e230-21c6-4cbd-ba1a-11ee7c3c5b6f.jsonl
