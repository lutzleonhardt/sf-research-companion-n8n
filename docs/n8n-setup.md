# n8n setup notes

The workflows run on n8n Cloud. This repository holds what the instance cannot
version on its own: a JSON export of every workflow and the source of every
Code node.

## Repository

- Node.js 22.18 or newer; it runs the TypeScript files in `tools/` directly.
- `npm install`, then `npm test`: type check first, then the tests. The
  project `.npmrc` pins the public npm registry so that the lockfile holds no
  other registry address.
- `nodes/` holds one TypeScript module per Code node. The file name is the node
  name in lower case with hyphens: `Prepare Transcript` is
  `nodes/prepare-transcript.ts`.
- `workflows/` holds one export per workflow, named the same way:
  `SF Analyze Episode` is `workflows/sf-analyze-episode.json`.
- `build/` holds the compiled node modules. It is generated and not committed.

## Code nodes

A Code node on n8n Cloud runs JavaScript as a function body: it cannot import,
cannot hold `export`, and must end with a top-level `return`. The repository
keeps each node as an ordinary TypeScript module instead, so that the compiler
checks it and tests import it, and generates the node's code from that module.

- A node module imports types only and cannot use Node.js APIs. Its default
  export is the function that does the work; it takes the n8n global `$input`
  as its parameter.
- `npm run copy:prepare-transcript` compiles the node modules and copies the
  code for `Prepare Transcript` to the clipboard. It uses `wl-copy` (Wayland).
- On another system, pipe the printed code into its clipboard tool:
  `npm run --silent node-code -- prepare-transcript | pbcopy`.
- To change a Code node, edit and test the module, then replace the node's
  whole code with the copied code. Do not edit the code in n8n.

## Exporting a workflow

1. Remove pinned data: open every node that shows a pin and unpin its output.
2. Open the workflow menu (the three dots in the top right corner) and choose
   **Download**.
3. Save the file in `workflows/` under the name given above.
4. Run `npm test`. The export check fails when a Code node's code differs from
   the code generated from its module or when the export still carries pinned
   data.

## Importing a workflow

1. Create a new workflow in n8n.
2. Open the workflow menu and choose **Import from File...**.
3. Select the export from `workflows/`.
