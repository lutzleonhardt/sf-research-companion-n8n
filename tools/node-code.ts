import { readFileSync } from 'node:fs';

const repositoryRoot = new URL('../', import.meta.url);

/**
 * Returns the code to paste into a Code node, taken from the compiled form of its module:
 * `nodes/prepare-transcript.ts` → `build/nodes/prepare-transcript.js`. n8n runs the code as a
 * function body, which cannot hold `export` and must end with a top-level `return`.
 */
export function nodeCode(moduleFile: string): string {
  const compiledFile = `build/${moduleFile.replace(/\.ts$/, '.js')}`;
  const compiledModule = readFileSync(new URL(compiledFile, repositoryRoot), 'utf8');
  return `${compiledModule.replace('export default ', 'const runNode = ')}\nreturn runNode($input);`;
}
