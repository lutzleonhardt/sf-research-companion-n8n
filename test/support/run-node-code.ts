import vm from 'node:vm';
import { nodeCode } from '../../tools/node-code.ts';

/** Runs a node's generated code the way n8n does: as the text of an async function that sees `$input`. */
export function runNodeCode(nodeName: string, $input: unknown): Promise<unknown> {
  // runInThisContext compiles like eval, but without access to this module's local variables.
  const run = vm.runInThisContext(`(async ($input) => {\n${nodeCode(nodeName)}\n})`);
  return run($input);
}
