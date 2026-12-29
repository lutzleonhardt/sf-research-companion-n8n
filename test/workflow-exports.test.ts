import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CODE, LLM_CHAIN, OUTPUT_PARSER, textToPaste } from '../tools/node-contents.ts';
import { episodeFieldDifferences, findExportProblems } from './support/workflow-export-check.ts';
import type { WorkflowExport } from './support/workflow-export-check.ts';

const workflowsDirectory = new URL('../workflows/', import.meta.url);
const syntheticExportsDirectory = new URL('../testdata/exports/', import.meta.url);

const readExport = (fileName: string, directory: URL): WorkflowExport =>
  JSON.parse(readFileSync(new URL(fileName, directory), 'utf8'));

const SYSTEM_MESSAGE_DIFFERS =
  'field "Chat Messages → System" of node "Extract Findings" differs from prompts/extract-findings.system.md';
const USER_MESSAGE_DIFFERS =
  'field "Prompt (User Message)" of node "Extract Findings" differs from prompts/extract-findings.user.md';

const prepareTranscriptNode = {
  name: 'Prepare Transcript',
  type: CODE,
  parameters: { jsCode: textToPaste('nodes/prepare-transcript.ts') },
};
// Reads `Prepare Transcript` and `Has Transcript` by name.
const verifyEvidenceNode = {
  name: 'Verify Evidence',
  type: CODE,
  parameters: { jsCode: textToPaste('nodes/verify-evidence.ts') },
};
const hasTranscriptNode = { name: 'Has Transcript', type: 'n8n-nodes-base.if', parameters: {} };

const chatModelSelecting = (model: string) => ({
  name: 'OpenAI Chat Model',
  type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
  parameters: { model: { value: model } },
});
const saveEpisodeWriting = (model: string, promptVersion: string) => ({
  name: 'Save Episode',
  type: 'n8n-nodes-base.dataTable',
  parameters: { columns: { value: { model, promptVersion } } },
});
// The version that the first line of the system message names.
const PROMPT_VERSION_IN_USE = textToPaste('prompts/extract-findings.system.md')
  .split('\n')[0]
  .replace('Prompt version: ', '');

const pushoverNodeWithUserKey = (userKey: string) => ({
  name: 'Notify Findings',
  type: 'n8n-nodes-base.pushover',
  parameters: { userKey },
});
const USER_KEY_OUTSIDE_VARIABLE =
  'node "Notify Findings" does not read its Pushover user key from a variable';

// A Radar whose `Map Episode` hands on and whose `Start Analysis` passes the given fields.
const radarStating = (handedOn: string[], passed: string[]) => ({
  nodes: [
    {
      name: 'Map Episode',
      type: 'n8n-nodes-base.set',
      parameters: { assignments: { assignments: handedOn.map((name) => ({ name })) } },
    },
    {
      name: 'Start Analysis',
      type: 'n8n-nodes-base.executeWorkflow',
      parameters: {
        workflowInputs: { value: Object.fromEntries(passed.map((name) => [name, 'synthetic'])) },
      },
    },
  ],
});
// An analysis whose `Manual Episode` holds and whose `From Radar` takes the given fields.
const analysisStating = (held: string[], taken: string[]) => ({
  nodes: [
    {
      name: 'Manual Episode',
      type: 'n8n-nodes-base.set',
      parameters: {
        jsonOutput: JSON.stringify(Object.fromEntries(held.map((name) => [name, 'synthetic']))),
      },
    },
    {
      name: 'From Radar',
      type: 'n8n-nodes-base.executeWorkflowTrigger',
      parameters: { workflowInputs: { values: taken.map((name) => ({ name })) } },
    },
  ],
});

// The chain as an export holds it when both messages come from the repository.
const extractFindingsWith = (userMessage: string) => ({
  name: 'Extract Findings',
  type: LLM_CHAIN,
  parameters: {
    text: userMessage,
    messages: { messageValues: [{ message: textToPaste('prompts/extract-findings.system.md') }] },
  },
});

describe('exported workflows', () => {
  it('hold what the repository pastes into their nodes and carry no pinned data', () => {
    const problemsByFile: Record<string, string[]> = {};
    for (const fileName of readdirSync(workflowsDirectory)) {
      const problems = findExportProblems(readExport(fileName, workflowsDirectory));
      if (problems.length > 0) {
        problemsByFile[fileName] = problems;
      }
    }

    expect(problemsByFile).toEqual({});
  });

  it('state the same episode fields in the Radar and in both entries of the analysis', () => {
    const radar = readExport('sf-radar.json', workflowsDirectory);
    const analysis = readExport('sf-analyze-episode.json', workflowsDirectory);

    expect(episodeFieldDifferences(radar, analysis)).toEqual([]);
  });
});

describe('export check', () => {
  it('accepts an export whose nodes hold the text the repository pastes into them', () => {
    const cleanExport = {
      nodes: [
        hasTranscriptNode,
        prepareTranscriptNode,
        extractFindingsWith(`=${textToPaste('prompts/extract-findings.user.md')}`),
        {
          name: 'Findings Schema',
          type: OUTPUT_PARSER,
          parameters: { inputSchema: textToPaste('schemas/findings-schema.json') },
        },
        verifyEvidenceNode,
      ],
      pinData: {},
    };

    expect(findExportProblems(cleanExport)).toEqual([]);
  });

  it('does not count whitespace at the end of the text a node holds', () => {
    const parserWithFinalLineBreak = {
      name: 'Findings Schema',
      type: OUTPUT_PARSER,
      parameters: { inputSchema: `${textToPaste('schemas/findings-schema.json')}\n` },
    };

    expect(findExportProblems({ nodes: [parserWithFinalLineBreak] })).toEqual([]);
  });

  it('reports a Code node whose code differs from the generated code (T1-AC-04)', () => {
    const problems = findExportProblems(readExport('code-differs.json', syntheticExportsDirectory));

    expect(problems).toEqual([
      'field "JavaScript" of node "Prepare Transcript" differs from nodes/prepare-transcript.ts',
    ]);
  });

  it('reports a chain whose messages differ from its prompt files (T2-AC-03)', () => {
    const problems = findExportProblems(
      readExport('chain-messages-differ.json', syntheticExportsDirectory),
    );

    expect(problems).toEqual([SYSTEM_MESSAGE_DIFFERS, USER_MESSAGE_DIFFERS]);
  });

  it('reports a chain without messages (T2-AC-03)', () => {
    const chainWithoutMessages = { name: 'Extract Findings', type: LLM_CHAIN, parameters: {} };

    expect(findExportProblems({ nodes: [chainWithoutMessages] })).toEqual([
      SYSTEM_MESSAGE_DIFFERS,
      USER_MESSAGE_DIFFERS,
    ]);
  });

  it('reports a user message that is a fixed value instead of an expression', () => {
    const chainWithFixedUserMessage = extractFindingsWith(
      textToPaste('prompts/extract-findings.user.md'),
    );

    expect(findExportProblems({ nodes: [chainWithFixedUserMessage] })).toEqual([
      USER_MESSAGE_DIFFERS,
    ]);
  });

  it('reports a parser whose schema differs from its schema file (T2-AC-03)', () => {
    const problems = findExportProblems(readExport('schema-differs.json', syntheticExportsDirectory));

    expect(problems).toEqual([
      'field "Input Schema" of node "Findings Schema" differs from schemas/findings-schema.json',
    ]);
  });

  it('reports a node that takes content from the repository but has no entry in the list', () => {
    const renamedParser = { name: 'Renamed Schema', type: OUTPUT_PARSER, parameters: {} };

    expect(findExportProblems({ nodes: [renamedParser] })).toEqual([
      'node "Renamed Schema" has no entry in tools/node-contents.ts',
    ]);
  });

  it('reports a Code node that reads a node the workflow does not contain (T3-AC-06)', () => {
    const exportWithoutHasTranscript = { nodes: [prepareTranscriptNode, verifyEvidenceNode] };

    expect(findExportProblems(exportWithoutHasTranscript)).toEqual([
      'node "Verify Evidence" refers to node "Has Transcript", which the workflow does not contain',
    ]);
  });

  it('reports a Code node that calls $ in a form the check cannot read', () => {
    const nodeWithNameInVariable = {
      name: 'Verify Evidence',
      type: CODE,
      parameters: { jsCode: "const nodeName = 'Has Transcript';\nreturn $(nodeName).all();" },
    };

    expect(findExportProblems({ nodes: [hasTranscriptNode, nodeWithNameInVariable] })).toEqual([
      'field "JavaScript" of node "Verify Evidence" differs from nodes/verify-evidence.ts',
      'node "Verify Evidence" calls $ with something other than a node name in single quotes',
    ]);
  });

  it('accepts a Save Episode that writes the model and the prompt version in use', () => {
    const consistentExport = {
      nodes: [
        chatModelSelecting('model-a'),
        extractFindingsWith(`=${textToPaste('prompts/extract-findings.user.md')}`),
        saveEpisodeWriting('model-a', PROMPT_VERSION_IN_USE),
      ],
    };

    expect(findExportProblems(consistentExport)).toEqual([]);
  });

  it('reports a Save Episode that writes another model than the extraction uses (T4-AC-05)', () => {
    const exportWithOtherModel = {
      nodes: [
        chatModelSelecting('model-a'),
        extractFindingsWith(`=${textToPaste('prompts/extract-findings.user.md')}`),
        saveEpisodeWriting('model-b', PROMPT_VERSION_IN_USE),
      ],
    };

    expect(findExportProblems(exportWithOtherModel)).toEqual([
      'node "Save Episode" writes the model "model-b", but node "OpenAI Chat Model" selects "model-a"',
    ]);
  });

  it('reports a Save Episode that writes another prompt version than the prompt in use (T4-AC-05)', () => {
    const exportWithOtherVersion = {
      nodes: [
        chatModelSelecting('model-a'),
        extractFindingsWith(`=${textToPaste('prompts/extract-findings.user.md')}`),
        saveEpisodeWriting('model-a', 'some-older-version'),
      ],
    };

    expect(findExportProblems(exportWithOtherVersion)).toEqual([
      'node "Save Episode" writes the prompt version "some-older-version", ' +
        `but the system message of node "Extract Findings" names "${PROMPT_VERSION_IN_USE}"`,
    ]);
  });

  it('accepts a Pushover node that reads its user key from a variable', () => {
    const nodeReadingVariable = pushoverNodeWithUserKey('={{ $vars.PUSHOVER_USER_KEY }}');

    expect(findExportProblems({ nodes: [nodeReadingVariable] })).toEqual([]);
  });

  it('reports a Pushover node that holds its user key as a fixed value', () => {
    const nodeWithFixedKey = pushoverNodeWithUserKey('synthetic-user-key');

    expect(findExportProblems({ nodes: [nodeWithFixedKey] })).toEqual([USER_KEY_OUTSIDE_VARIABLE]);
  });

  it('reports a Pushover node whose expression holds a user key next to the variable', () => {
    const nodeWithKeyInExpression = pushoverNodeWithUserKey(
      "={{ $vars.PUSHOVER_USER_KEY ?? 'synthetic-user-key' }}",
    );

    expect(findExportProblems({ nodes: [nodeWithKeyInExpression] })).toEqual([
      USER_KEY_OUTSIDE_VARIABLE,
    ]);
  });

  it('reports pinned data (T1-AC-05)', () => {
    const problems = findExportProblems(readExport('pinned-data.json', syntheticExportsDirectory));

    expect(problems).toEqual(['pinned data on: Manual Episode']);
  });
});

describe('episode fields of the Radar and the analysis', () => {
  it('accepts four nodes that state the same fields, in any order', () => {
    const radar = radarStating(['title', 'guid'], ['guid', 'title']);
    const analysis = analysisStating(['guid', 'title'], ['title', 'guid']);

    expect(episodeFieldDifferences(radar, analysis)).toEqual([]);
  });

  it('reports a field that only one of Map Episode and Manual Episode has', () => {
    const radar = radarStating(['guid', 'transcriptURL'], ['guid', 'transcriptUrl']);
    const analysis = analysisStating(['guid', 'transcriptUrl'], ['guid', 'transcriptUrl']);

    expect(episodeFieldDifferences(radar, analysis)).toEqual([
      'node "Map Episode" has the episode field "transcriptURL", which node "Manual Episode" does not hold',
      'node "Map Episode" lacks the episode field "transcriptUrl", which node "Manual Episode" holds',
    ]);
  });

  it('reports an input that From Radar takes under another name than Manual Episode holds', () => {
    const radar = radarStating(['guid', 'transcriptUrl'], ['guid', 'transcriptUrl']);
    const analysis = analysisStating(['guid', 'transcriptUrl'], ['guid', 'transcriptURL']);

    expect(episodeFieldDifferences(radar, analysis)).toEqual([
      'node "From Radar" has the episode field "transcriptURL", which node "Manual Episode" does not hold',
      'node "From Radar" lacks the episode field "transcriptUrl", which node "Manual Episode" holds',
    ]);
  });

  it('reports a field that Start Analysis does not pass', () => {
    const radar = radarStating(['guid', 'audioUrl'], ['guid']);
    const analysis = analysisStating(['guid', 'audioUrl'], ['guid', 'audioUrl']);

    expect(episodeFieldDifferences(radar, analysis)).toEqual([
      'node "Start Analysis" lacks the episode field "audioUrl", which node "Manual Episode" holds',
    ]);
  });
});
