import vm from 'node:vm';
import { textToPaste } from '../../tools/node-contents.ts';

/**
 * Runs a Code node's code the way n8n does: as the text of an async function that sees `$input`
 * and `$`. A node that reads no other node by name needs no `$`.
 */
export function runNodeCode(moduleFile: string, $input: unknown, $?: unknown): Promise<unknown> {
  // runInThisContext compiles like eval, but without access to this module's local variables.
  const run = vm.runInThisContext(`(async ($input, $) => {\n${textToPaste(moduleFile)}\n})`);
  return run($input, $);
}
