import { readFileSync } from 'node:fs';
import { nodeCode } from './node-code.ts';

// Node types as a workflow export names them.
export const CODE = 'n8n-nodes-base.code';
export const LLM_CHAIN = '@n8n/n8n-nodes-langchain.chainLlm'; // Basic LLM Chain
export const OUTPUT_PARSER = '@n8n/n8n-nodes-langchain.outputParserStructured'; // Structured Output Parser

export type NodeType = typeof CODE | typeof LLM_CHAIN | typeof OUTPUT_PARSER;

/** The fields that take content from the repository, as the n8n editor labels them. */
export type Field =
  | 'JavaScript'
  | 'Chat Messages → System'
  | 'Prompt (User Message)'
  | 'Input Schema';

/** One thing that is pasted by hand from the repository into a node of an n8n workflow. */
export interface NodeContent {
  /** The name of the node in n8n. */
  node: string;
  nodeType: NodeType;
  /** The field of the node to paste into. */
  field: Field;
  /** The source in the repository. */
  file: string;
  /** What goes wrong when the text is pasted the obvious way, and how to paste instead. */
  pasteNote?: string;
}

/** The only place that says which file belongs to which node. Paste list and export check read it. */
export const NODE_CONTENTS: NodeContent[] = [
  {
    node: 'Prepare Transcript',
    nodeType: CODE,
    field: 'JavaScript',
    file: 'nodes/prepare-transcript.ts',
  },
  {
    node: 'Extract Findings',
    nodeType: LLM_CHAIN,
    field: 'Chat Messages → System',
    file: 'prompts/extract-findings.system.md',
    pasteNote:
      'The field Message has one line and turns line breaks into spaces. ' +
      'Paste in its dialog "Edit Message", opened with the icon above the field.',
  },
  {
    node: 'Extract Findings',
    nodeType: LLM_CHAIN,
    field: 'Prompt (User Message)',
    file: 'prompts/extract-findings.user.md',
    pasteNote:
      'Switch the field to Expression before pasting. ' +
      'As a fixed value, the placeholders in double braces reach the model unfilled.',
  },
  {
    node: 'Findings Schema',
    nodeType: OUTPUT_PARSER,
    field: 'Input Schema',
    file: 'schemas/findings-schema.json',
  },
  {
    node: 'Verify Evidence',
    nodeType: CODE,
    field: 'JavaScript',
    file: 'nodes/verify-evidence.ts',
  },
  {
    node: 'Split Findings',
    nodeType: CODE,
    field: 'JavaScript',
    file: 'nodes/split-findings.ts',
  },
];

const repositoryRoot = new URL('../', import.meta.url);

/**
 * Returns the file whose whole text is pasted into the field: for a Code node the code generated
 * from its module, which the paste list writes, otherwise the source itself.
 */
export function fileToCopy(content: NodeContent): string {
  if (content.nodeType === CODE) {
    return content.file.replace('nodes/', 'build/paste/').replace(/\.ts$/, '.js');
  }
  return content.file;
}

/**
 * Returns the text to paste for the entry with the source `file`: for a Code node the code
 * generated from its module, otherwise the text of the file without the line break at its end.
 */
export function textToPaste(file: string): string {
  const content = NODE_CONTENTS.find((entry) => entry.file === file);
  if (content === undefined) {
    throw new Error(`No entry for file "${file}" in tools/node-contents.ts`);
  }

  if (content.nodeType === CODE) {
    return nodeCode(file);
  }
  return readFileSync(new URL(file, repositoryRoot), 'utf8').trimEnd();
}
