import { nodeCode } from '../../tools/node-code.ts';

const CODE_NODE_TYPE = 'n8n-nodes-base.code';

/** The parts of an n8n workflow export that the check reads. */
export interface WorkflowExport {
  nodes: Array<{ name: string; type: string; parameters: { jsCode?: string } }>;
  pinData?: Record<string, unknown>;
}

/** Lists what keeps a workflow export from being committed; an empty list means it is clean. */
export function findExportProblems(workflowExport: WorkflowExport): string[] {
  const problems: string[] = [];

  const pinnedNodeNames = Object.keys(workflowExport.pinData ?? {});
  if (pinnedNodeNames.length > 0) {
    problems.push(`pinned data on: ${pinnedNodeNames.join(', ')}`);
  }

  for (const node of workflowExport.nodes) {
    if (node.type === CODE_NODE_TYPE && node.parameters.jsCode !== nodeCode(node.name)) {
      problems.push(`code of node "${node.name}" differs from the code generated from its module`);
    }
  }

  return problems;
}
