import { readFileSync } from 'node:fs';

const compiledNodesDirectory = new URL('../build/nodes/', import.meta.url);

/**
 * Returns the code to paste into the Code node `nodeName`, taken from its compiled module:
 * `Prepare Transcript` or `prepare-transcript` → `build/nodes/prepare-transcript.js`. n8n runs
 * the code as a function body, which cannot hold `export` and must end with a top-level `return`.
 */
export function nodeCode(nodeName: string): string {
  const fileName = `${nodeName.toLowerCase().replaceAll(' ', '-')}.js`;
  const compiledModule = readFileSync(new URL(fileName, compiledNodesDirectory), 'utf8');
  return `${compiledModule.replace('export default ', 'const runNode = ')}\nreturn runNode($input);`;
}
