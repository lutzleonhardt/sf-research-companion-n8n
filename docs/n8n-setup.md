# n8n setup notes

The workflows run on n8n Cloud. This repository holds what the instance cannot
version on its own: a JSON export of every workflow, the source of
everything that is pasted into a node by hand (the code of Code nodes, the
messages of LLM chains and output schemas), and the columns of the data tables
that the workflows write to.

## Repository

- Node.js 22.18 or newer; it runs the TypeScript files in `tools/` directly.
- `npm install`, then `npm test`: type check first, then the tests. The
  project `.npmrc` pins the public npm registry so that the lockfile holds no
  other registry address.
- `tools/node-contents.ts` lists everything that is pasted into a node: the
  name and the type of the node, the field to paste into, and the source file.
  No other place holds this assignment; `npm run paste-list` and the export
  check read the list.
- `nodes/` holds one TypeScript module per Code node, `prompts/` the system
  and user messages of Basic LLM Chain nodes, and `schemas/` the output
  schemas of Structured Output Parser nodes.
- `workflows/` holds one export per workflow. The file name is the workflow
  name in lower case with hyphens: `SF Analyze Episode` is
  `workflows/sf-analyze-episode.json`.
- `build/` holds the compiled node modules and the code to paste into Code
  nodes. It is generated and not committed.

## Pasting content into a node

- `npm run paste-list` prints, for every node, the fields that take content
  and the file that holds the text for each.
- Open the file, select all, copy, and replace the whole content of the field
  in n8n. The line break at the end of a file does not matter.
- Do not edit a pasted text in n8n: to change it, edit the source, run
  `npm test`, and paste again.
- For a further node or field, add an entry to the list.

## Code nodes

A Code node on n8n Cloud runs JavaScript as a function body: it cannot import,
cannot hold `export`, and must end with a top-level `return`. The repository
keeps each node as an ordinary TypeScript module instead, so that the compiler
checks it and tests import it, and generates the node's code from that module.

- A node module imports types only and cannot use Node.js APIs. Its default
  export is the function that does the work. The generated code calls it with
  the n8n globals `$input` and `$`; a module declares those it uses as
  parameters, under these names.
- A further export, such as a list that a test compares with a schema, becomes
  a plain declaration in the generated code.
- A module reads the output of another node with `$('Node Name')`: the name
  as a string literal in single quotes, directly in the call. n8n reads these
  calls from the code text to decide which nodes' data the code gets, and the
  export check reads them the same way.
- The text to paste is the generated file in `build/paste/`, which
  `npm run paste-list` writes, not the module itself.

## Messages and schemas

- A system message is the one message under **Chat Messages** of a Basic LLM
  Chain node, with the type **System**. Its field **Message** has one line and
  turns the line breaks of a pasted text into spaces. Paste in the dialog
  **Edit Message** instead, which the icon above the field opens.
- A user message is the field **Prompt (User Message)** of the same node, with
  **Source for Prompt (User Message)** set to **Define below**. Its file holds
  n8n expressions in double braces, so switch the field to **Expression**
  before pasting; as a fixed value they would reach the model unfilled.
- For a schema, set **Schema Type** of the Structured Output Parser node to
  **Define using JSON Schema**. A schema cannot use `$ref`; the parser does
  not support it.
- The parser places what the schema describes under the key `output`: the
  item that `Extract Findings` hands on is `{ "output": { "findings": [...] } }`.

## OpenAI credential and model

- `OpenAI Chat Model` needs a credential of the type **OpenAI**. Create it
  from the node: its credential field offers to create a new one. Enter an API
  key of the OpenAI platform account.
- The key is stored in n8n only. An export holds the id and the name of the
  credential, so give it a name without personal details.
- After importing a workflow into another instance, open `OpenAI Chat Model`
  and select a credential of that instance.
- The model is `gpt-6-astra`. Add no options to the node: the model rejects a
  temperature override, and n8n sends none as long as the option is not set.
- `Save Episode` writes the name of the model and the version of the prompt to
  the episode's row, as fixed values. After changing the model or the first
  line of the system message, change them there too; the export check compares
  them.

## Data tables

`SF Analyze Episode` writes its results to two data tables of the n8n
instance, and `SF Radar` adds the row of an episode to the first of them
before its analysis starts. The tables belong to the project, not to a
workflow, and an export does not contain them. `SF Analyze Episode` holds two
nodes that create them:

- Before the first run, open the node `Create sf_findings` and choose
  **Execute step**. It runs `Create sf_episodes` first. The two nodes hang on
  no trigger, so no run of the workflow executes them.
- Both nodes have the option **Reuse Existing Tables**: they create a table
  that is missing and leave an existing one as it is, also when its columns
  differ from the ones below.
- n8n adds the columns `id`, `createdAt` and `updatedAt` itself.

`sf_episodes` holds one row per episode:

| Column | Type | Holds |
| --- | --- | --- |
| `guid` | string | The identifier of the episode in the feed |
| `title` | string | |
| `episodeUrl` | string | |
| `transcriptUrl` | string | Empty when the episode has no published transcript |
| `publishedAt` | date | |
| `status` | string | `queued`, `done` or `skipped_no_transcript` |
| `transcriptSource` | string | `feed` |
| `model` | string | The model that extracted the findings |
| `promptVersion` | string | The version of the prompt it was given |
| `analyzedAt` | date | |
| `findingsCount` | number | Findings that `Verify Evidence` kept |
| `droppedCount` | number | Findings that `Verify Evidence` dropped |

`sf_findings` holds one row per kept finding. Its columns are the fields of an
item that `Split Findings` emits, and `Insert Finding` maps them by name:

| Column | Type | Holds |
| --- | --- | --- |
| `guid` | string | The episode the finding belongs to |
| `episodeTitle` | string | |
| `findingId` | string | `f001`, `f002`, … in transcript order, per episode |
| `game` | string | |
| `platform` | string | |
| `version` | string | |
| `category` | string | |
| `kind` | string | |
| `question` | string | |
| `quote` | string | Verbatim from the transcript |
| `whyOpen` | string | |
| `howResearchCouldHelp` | string | |
| `segmentStart` | number | Index of the first transcript segment cited |
| `segmentEnd` | number | Index of the last transcript segment cited |
| `timeStartSec` | number | Start of the first cited segment, in seconds |
| `timeLabel` | string | The same time as `h:mm:ss` or `m:ss` |
| `speaker` | string | Empty when the quote has no single speaker |

The nodes that write to the tables depend on these settings:

- Every Data Table node selects its table **By Name**, so an export holds the
  name of the table and no address of the instance.
- `Clear Findings` has the node setting **Always Output Data**. It hands on
  the rows it deleted, and without the setting a run would end there when the
  episode has no rows yet.
- `Split Findings` reads the result of `Verify Evidence` by name, because its
  input is what `Clear Findings` handed on.
- `Insert Finding` has the mapping mode **Map Automatically**: every field of
  an incoming item goes to the column of the same name.
- `Save Episode` has the node setting **Execute Once**, because
  `Clear Findings` hands on one item per deleted row.
- `Split Findings` lies above `Save Episode` on the canvas. n8n runs the
  branches of one output one after the other, the upper one first, so an
  episode is marked `done` after its findings are stored.

A column has a name and a type only, so nothing but the workflow keeps rows
unique. `Queue Episode` inserts a row only for a `guid` that `Unseen Only` did
not find, and `Save Episode` and `Mark Skipped` upsert by `guid`, which leaves
one row per episode. `Clear Findings` deletes the rows of the episode before
`Insert Finding` writes the new ones, so analyzing an episode again replaces
its findings, and `findingId` is unique only together with `guid`.

## Pushover notifications

`Notify Findings` in `SF Analyze Episode` and `Notify Error` in
`SF Error Handler` each push one message to a phone through Pushover.
`Has Findings` lets a run reach `Notify Findings` only when `Verify Evidence`
kept at least one finding.

- Both nodes need a credential of the type **Pushover API**. It holds the API
  token of a Pushover application. Create the application in the Pushover
  dashboard and the credential from one of the nodes.
- The credential does not hold the user key, which names the Pushover account
  that receives the push. The Pushover node keeps it in its field **User Key**,
  and an export contains that field. The key is therefore a variable of the
  n8n instance: on the tab **Variables** of the overview, add
  `PUSHOVER_USER_KEY` with the scope of the project that holds the workflows
  (**Personal** for the personal project).
- Both nodes read the key with the expression `{{ $vars.PUSHOVER_USER_KEY }}`.
  The export check reports a Pushover node whose field holds anything else.
- Variables are part of the Pro and Enterprise plans of n8n Cloud. On a plan
  without them the nodes have no user key to send.
- **Priority** is **Normal Priority** in both nodes. The default of the node,
  **Lowest Priority**, delivers a message without a notification.
- Pushover accepts 1,024 characters in a message and 250 in a title. The
  expressions in both nodes cut their text to these lengths.
- After importing the workflows into another instance, create the variable and
  select a Pushover credential of that instance in both nodes.

## Error workflow

`SF Error Handler` starts with an Error Trigger. n8n runs it when an execution
fails in a workflow that names it as its error workflow.

- In `SF Analyze Episode` and in `SF Radar`, open the workflow menu, choose
  **Settings** and select `SF Error Handler` under **Error Workflow**. The
  export stores the id of that workflow, so select it again after an import
  into another instance.
- An analysis that the Radar started is an execution of `SF Analyze Episode`:
  when it fails, n8n starts the error workflow that `SF Analyze Episode`
  names, and the Radar's run is not affected.
- Publish `SF Error Handler`. n8n does not start an error workflow that is not
  published.
- n8n starts no error workflow for a manual execution: a run started with
  **Execute workflow** shows its error in the editor only.
- To try the handler on its own, choose **Execute workflow** in
  `SF Error Handler`. The Error Trigger then hands on an example event.

## Reading the feed

`SF Radar` reads the public feed of the podcast every hour and hands on the
five newest episodes. Each carries the six fields that `Manual Episode` holds
in `SF Analyze Episode`: `guid`, `title`, `publishedAt`, `episodeUrl`,
`transcriptUrl` and `audioUrl`.

- `Fetch Feed` requests the feed with **Response Format** set to **Text**,
  which puts the whole feed into the field `data`. It has the node setting
  **Retry On Fail**.
- `Parse Feed` turns that text into one object, and `Split Episodes` turns its
  list `rss.channel.item` into one item per episode.
- The XML node represents an element by what it holds. An element with text
  only is a string. An element with attributes is an object with one field per
  attribute and its text under `_`. An element that occurs several times is a
  list, and an element that is absent is no field at all.
- `<guid>` carries an attribute, so `Map Episode` reads its text from `guid._`.
- An episode with a published transcript has two `podcast:transcript`
  elements, one of the type `application/json` and one of the type `text/vtt`;
  most older episodes have none. `Map Episode` first makes a list of whatever
  it finds, with `[… ?? []].flat()`, so that no element, one element and
  several are read the same way. It then takes the `url` of the JSON element.
  Without one, `transcriptUrl` is empty, and `SF Analyze Episode` stores the
  episode as `skipped_no_transcript`.
- `publishedAt` is `<pubDate>` as an ISO timestamp in UTC. The feed writes the
  date as `Thu, 17 Dec 2026 08:29:11 +0000`, and `Sort By Date` compares text:
  ISO timestamps of one time zone sort by time, the feed's form does not. That
  is why `Map Episode` comes before `Sort By Date`.
- The node **RSS Read** would replace `Fetch Feed`, `Parse Feed` and
  `Split Episodes`, but it hands on only the first of several elements with
  the same name. Which transcript an episode gets would then depend on the
  order of the two elements in the feed.
- In the workflow settings, **Save successful production executions** is
  **Do not save**. A run holds the whole feed three times, as text, as one
  object and as one item per episode, and a saved execution would store all of
  it every hour.

## Handing episodes to the analysis

Behind `Newest Episodes`, `SF Radar` starts one analysis for every episode
that `sf_episodes` does not list yet.

- `Unseen Only` is a Data Table node with the operation **If Row Does Not
  Exist** and the condition that `guid` equals `{{ $json.guid }}`. It hands on
  the items without a row. When every episode is listed it hands on nothing,
  and the run ends there.
- `Queue Episode` inserts one row per item with the status `queued`, before
  the analysis starts. That row is the only guard against a second start: the
  next run finds the `guid`. The Radar compares nothing but the `guid`, so it
  starts no listed episode again, whatever the status of its row.
- `Start Analysis` is an Execute Sub-workflow node that calls
  `SF Analyze Episode`. **Mode** is **Run once for each item**, which gives
  every episode an execution of its own. The option **Wait For Sub-Workflow
  Completion** is off: the Radar does not wait, and a failing analysis fails
  only its own execution.
- `Start Analysis` reads the six fields from `Unseen Only`, with
  `{{ $('Unseen Only').item.json.guid }}` and so on. Its own input is the row
  that `Queue Episode` inserted, and `sf_episodes` has no column `audioUrl`.
- `From Radar` in `SF Analyze Episode` is the trigger **When Executed by
  Another Workflow** with the six fields as inputs of the type **String**. It
  is connected to `Has Transcript`, as `Manual Episode` is. The nodes behind
  read the episode from `Has Transcript`, so both entries take the same path.
- `From Radar` hands on the inputs it declares and nothing else, and it fills
  an input that it does not receive with `null`. A misspelled name therefore
  fails no run, which is why the export check compares the names.
- A failed analysis leaves its episode `queued`, and the Radar does not start
  it again. Resume it with a retry of the failed execution, as described
  below.

## Publishing and workflow settings

The schedule of `SF Radar` fires only while the workflow is published, and a
run that the schedule started calls the published version of
`SF Analyze Episode`.

- Publish `SF Error Handler` first, then `SF Analyze Episode`, then
  `SF Radar`. While `SF Analyze Episode` is not published, `Start Analysis`
  fails after `Queue Episode` has inserted the rows.
- Publishing `SF Radar` starts the hourly runs. The first one analyzes each of
  the five newest episodes that `sf_episodes` does not list: up to five calls
  of the model and five pushes.
- After a change to `SF Analyze Episode`, publish it again. Until then the
  scheduled runs of the Radar call the version published before. A run of the
  Radar that is started in the editor calls the saved draft instead.
- Settings of `SF Radar`: **Error Workflow** is `SF Error Handler`, and
  successful executions are not saved (see "Reading the feed"). Failed ones
  are, which is the default.
- Settings of `SF Analyze Episode`: **Error Workflow** is `SF Error Handler`,
  and executions are saved, which is the default. Only a stored execution can
  be retried.
- To resume a failed analysis, open the executions of `SF Analyze Episode`
  and choose **Retry execution** on the failed one. The retry continues at
  the node that failed, with the data the execution stored. **Retry with
  currently saved workflow** runs the workflow as it is saved now, which is
  the choice after a fix; **Retry with original workflow** runs it as it was
  when the execution failed.
- When `Start Analysis` itself fails, the episodes of that run are `queued`
  and no analysis was started. Retry the failed execution of `SF Radar` the
  same way.

## Exporting a workflow

1. Remove pinned data: open every node that shows a pin and unpin its output.
2. Open the workflow menu (the three dots in the top right corner) and choose
   **Download**.
3. Save the file in `workflows/` under the name given above.
4. Run `npm test`. The export check fails when a node holds another text than
   its entry in `tools/node-contents.ts` yields, when a Code, Basic LLM Chain
   or Structured Output Parser node has no entry, when a Code node reads a
   node by name that the workflow does not contain, when `Save Episode` writes
   another model or prompt version than the extraction uses, when a Pushover
   node does not read its user key from a variable, when `Map Episode` or
   `Start Analysis` of `SF Radar` or `From Radar` of `SF Analyze Episode`
   states other episode fields than `Manual Episode` holds, or when the export
   still carries pinned data.

## Importing a workflow

1. Create a new workflow in n8n.
2. Open the workflow menu and choose **Import from File...**.
3. Select the export from `workflows/`.
4. An export holds the ids that other workflows have on the instance it came
   from. In `Start Analysis` of `SF Radar`, select `SF Analyze Episode` again,
   and select the error workflow again as described above.
5. Publish the workflows as described under "Publishing and workflow
   settings".
