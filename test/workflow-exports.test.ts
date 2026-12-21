import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { nodeCode } from '../tools/node-code.ts';
import { findExportProblems } from './support/workflow-export-check.ts';
import type { WorkflowExport } from './support/workflow-export-check.ts';

const workflowsDirectory = new URL('../workflows/', import.meta.url);
const syntheticExportsDirectory = new URL('../testdata/exports/', import.meta.url);

const readExport = (fileName: string, directory: URL): WorkflowExport =>
  JSON.parse(readFileSync(new URL(fileName, directory), 'utf8'));

describe('exported workflows', () => {
  it('hold the repository code in every Code node and carry no pinned data', () => {
    const problemsByFile: Record<string, string[]> = {};
    for (const fileName of readdirSync(workflowsDirectory)) {
      const problems = findExportProblems(readExport(fileName, workflowsDirectory));
      if (problems.length > 0) {
        problemsByFile[fileName] = problems;
      }
    }

    expect(problemsByFile).toEqual({});
  });
});

describe('export check', () => {
  it('accepts an export whose Code node holds the code generated from its module', () => {
    const cleanExport = {
      nodes: [
        {
          name: 'Prepare Transcript',
          type: 'n8n-nodes-base.code',
          parameters: { jsCode: nodeCode('Prepare Transcript') },
        },
      ],
      pinData: {},
    };

    expect(findExportProblems(cleanExport)).toEqual([]);
  });

  it('reports a Code node whose code differs from the generated code (T1-AC-04)', () => {
    const problems = findExportProblems(readExport('code-differs.json', syntheticExportsDirectory));

    expect(problems).toEqual([
      'code of node "Prepare Transcript" differs from the code generated from its module',
    ]);
  });

  it('reports pinned data (T1-AC-05)', () => {
    const problems = findExportProblems(readExport('pinned-data.json', syntheticExportsDirectory));

    expect(problems).toEqual(['pinned data on: Manual Episode']);
  });
});
