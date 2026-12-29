import {
  CODE,
  LLM_CHAIN,
  NODE_CONTENTS,
  OUTPUT_PARSER,
  textToPaste,
} from '../../tools/node-contents.ts';
import type { Field } from '../../tools/node-contents.ts';

/** A chat message of a Basic LLM Chain. */
interface ChatMessage {
  type?: string;
  message?: string;
}

interface ExportedNode {
  name: string;
  type: string;
  parameters: {
    /** Code node: the code it runs. */
    jsCode?: string;
    /** Basic LLM Chain: the user message. */
    text?: string;
    /** Basic LLM Chain: the messages sent before the user message. */
    messages?: { messageValues?: ChatMessage[] };
    /** Structured Output Parser: the JSON Schema as text. */
    inputSchema?: string;
    /** OpenAI Chat Model: the model it selects. */
    model?: { value?: string };
    /** Data Table: the values it writes, by column name. */
    columns?: { value?: Record<string, unknown> | null };
    /** Pushover: the key of the user who receives the push. */
    userKey?: string;
    /** Edit Fields with single fields: the fields it sets. */
    assignments?: { assignments?: { name: string }[] };
    /** Edit Fields in JSON mode: the item it hands on, as JSON text. */
    jsonOutput?: string;
  };
}

/** The parts of an n8n workflow export that the check reads. */
export interface WorkflowExport {
  nodes: ExportedNode[];
  pinData?: Record<string, unknown>;
}

/** Lists what keeps a workflow export from being committed; an empty list means it is clean. */
export function findExportProblems(workflowExport: WorkflowExport): string[] {
  const problems: string[] = [];

  const pinnedNodeNames = Object.keys(workflowExport.pinData ?? {});
  if (pinnedNodeNames.length > 0) {
    problems.push(`pinned data on: ${pinnedNodeNames.join(', ')}`);
  }

  const nodeNames = workflowExport.nodes.map((node) => node.name);
  for (const node of workflowExport.nodes) {
    problems.push(...differencesFromRepository(node));
    problems.push(...unresolvedNodeReferences(node, nodeNames));
    problems.push(...userKeysOutsideVariables(node));
  }
  problems.push(...provenanceDifferences(workflowExport.nodes));

  return problems;
}

/**
 * `Map Episode` of the Radar hands on the episode fields that `Manual Episode` of the analysis
 * holds for a run on demand. Names every field that only one of the two nodes has.
 */
export function episodeFieldDifferences(radar: WorkflowExport, analysis: WorkflowExport): string[] {
  const mapEpisode = radar.nodes.find((node) => node.name === 'Map Episode');
  const manualEpisode = analysis.nodes.find((node) => node.name === 'Manual Episode');

  const handedOn = (mapEpisode?.parameters.assignments?.assignments ?? []).map((field) => field.name);
  const held = Object.keys(JSON.parse(manualEpisode?.parameters.jsonOutput ?? '{}'));

  const onlyHandedOn = handedOn.filter((name) => !held.includes(name));
  const onlyHeld = held.filter((name) => !handedOn.includes(name));
  return [
    ...onlyHandedOn.map(
      (name) => `node "Map Episode" hands on "${name}", which node "Manual Episode" does not hold`,
    ),
    ...onlyHeld.map(
      (name) => `node "Map Episode" does not hand on "${name}", which node "Manual Episode" holds`,
    ),
  ];
}

const TYPES_WITH_CONTENT: string[] = [CODE, LLM_CHAIN, OUTPUT_PARSER];

/**
 * Names what keeps a node from matching the repository. Every node of a type that takes content
 * from the repository needs an entry in the list, so a renamed or new node cannot go unchecked.
 */
function differencesFromRepository(node: ExportedNode): string[] {
  if (!TYPES_WITH_CONTENT.includes(node.type)) {
    return [];
  }

  const contents = NODE_CONTENTS.filter((content) => content.node === node.name);
  if (contents.length === 0) {
    return [`node "${node.name}" has no entry in tools/node-contents.ts`];
  }

  const differences: string[] = [];
  for (const content of contents) {
    // Whitespace at the end does not count: a field can end with a line break that n8n does not show.
    const heldText = textHeldBy(node, content.field)?.trimEnd();
    if (heldText !== textToPaste(content.file)) {
      differences.push(`field "${content.field}" of node "${node.name}" differs from ${content.file}`);
    }
  }
  return differences;
}

// A Code node reads the output of another node with `$('Node Name')`. The generated code keeps
// the single quotes of its module.
const NODE_REFERENCE = /\$\('([^']+)'\)/g;
const LOOKUP_CALL = /\$\(/g;

/**
 * Names the nodes a Code node reads by name that the workflow does not contain; n8n would fail
 * there at run time. A call in another form is a problem too, because it cannot be checked.
 */
function unresolvedNodeReferences(node: ExportedNode, nodeNames: string[]): string[] {
  if (node.type !== CODE) {
    return [];
  }

  const code = node.parameters.jsCode ?? '';
  const referencedNames = [...code.matchAll(NODE_REFERENCE)].map((match) => match[1]);
  const missingNames = [...new Set(referencedNames)].filter((name) => !nodeNames.includes(name));
  const problems = missingNames.map(
    (name) => `node "${node.name}" refers to node "${name}", which the workflow does not contain`,
  );

  const lookupCallCount = [...code.matchAll(LOOKUP_CALL)].length;
  if (lookupCallCount > referencedNames.length) {
    problems.push(`node "${node.name}" calls $ with something other than a node name in single quotes`);
  }
  return problems;
}

const PUSHOVER = 'n8n-nodes-base.pushover';
// A field in expression mode that holds nothing but one variable of the n8n instance.
const VARIABLE_ONLY = /^=\{\{\s*\$vars\.\w+\s*\}\}$/;

/**
 * A Pushover node keeps the user key in a field, not in its credential, so an export carries a key
 * that is typed there into the repository. Names a node that does not read the key from a variable.
 */
function userKeysOutsideVariables(node: ExportedNode): string[] {
  if (node.type !== PUSHOVER || VARIABLE_ONLY.test(node.parameters.userKey ?? '')) {
    return [];
  }
  return [`node "${node.name}" does not read its Pushover user key from a variable`];
}

// The first line of a system message names the version of the prompt.
const PROMPT_VERSION_LINE = /^Prompt version: (.+)$/;

/**
 * `Save Episode` writes the model and the prompt version of an analysis as fixed values. Names
 * where they differ from the model that `OpenAI Chat Model` selects and from the version that the
 * system message of `Extract Findings` names.
 */
function provenanceDifferences(nodes: ExportedNode[]): string[] {
  const saveEpisode = nodes.find((node) => node.name === 'Save Episode');
  if (saveEpisode === undefined) {
    return [];
  }

  const written = saveEpisode.parameters.columns?.value ?? {};
  const chatModel = nodes.find((node) => node.name === 'OpenAI Chat Model');
  const selectedModel = chatModel?.parameters.model?.value;
  const promptVersion = promptVersionOf(nodes.find((node) => node.name === 'Extract Findings'));

  const differences: string[] = [];
  if (written.model !== selectedModel) {
    differences.push(
      `node "Save Episode" writes the model ${JSON.stringify(written.model)}, ` +
        `but node "OpenAI Chat Model" selects ${JSON.stringify(selectedModel)}`,
    );
  }
  if (written.promptVersion !== promptVersion) {
    differences.push(
      `node "Save Episode" writes the prompt version ${JSON.stringify(written.promptVersion)}, ` +
        `but the system message of node "Extract Findings" names ${JSON.stringify(promptVersion)}`,
    );
  }
  return differences;
}

function promptVersionOf(chain: ExportedNode | undefined): string | undefined {
  if (chain === undefined) {
    return undefined;
  }
  const firstLine = systemMessageOf(chain)?.split('\n')[0] ?? '';
  return PROMPT_VERSION_LINE.exec(firstLine)?.[1];
}

/** The text an exported node holds in a field that the repository fills. */
function textHeldBy(node: ExportedNode, field: Field): string | undefined {
  switch (field) {
    case 'JavaScript':
      return node.parameters.jsCode;
    case 'Chat Messages → System':
      return systemMessageOf(node);
    case 'Prompt (User Message)':
      return expressionTextOf(node.parameters.text);
    case 'Input Schema':
      return node.parameters.inputSchema;
  }
}

// n8n's name for a system message. It is the default, so a message without a type is one too.
const SYSTEM_MESSAGE_TYPE = 'SystemMessagePromptTemplate';

function isSystemMessage(message: ChatMessage): boolean {
  return message.type === undefined || message.type === SYSTEM_MESSAGE_TYPE;
}

function systemMessageOf(node: ExportedNode): string | undefined {
  const messages = node.parameters.messages?.messageValues ?? [];
  return messages.find(isSystemMessage)?.message;
}

/**
 * The text of a field in expression mode, which an export marks with a leading `=`. A fixed value
 * yields nothing, because n8n would not fill in its placeholders.
 */
function expressionTextOf(value: string | undefined): string | undefined {
  return value?.startsWith('=') ? value.slice(1) : undefined;
}
