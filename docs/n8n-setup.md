# n8n setup notes

The workflows run on n8n Cloud. This repository holds what the instance cannot
version on its own: a JSON export of every workflow and the source of
everything that is pasted into a node by hand: the code of Code nodes, the
messages of LLM chains and output schemas.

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

## Exporting a workflow

1. Remove pinned data: open every node that shows a pin and unpin its output.
2. Open the workflow menu (the three dots in the top right corner) and choose
   **Download**.
3. Save the file in `workflows/` under the name given above.
4. Run `npm test`. The export check fails when a node holds another text than
   its entry in `tools/node-contents.ts` yields, when a Code, Basic LLM Chain
   or Structured Output Parser node has no entry, when a Code node reads a
   node by name that the workflow does not contain, or when the export still
   carries pinned data.

## Importing a workflow

1. Create a new workflow in n8n.
2. Open the workflow menu and choose **Import from File...**.
3. Select the export from `workflows/`.
