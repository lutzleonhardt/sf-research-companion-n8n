import { nodeCode } from './node-code.ts';

const nodeName = process.argv[2];
if (!nodeName) {
  console.error('Usage: npm run --silent node-code -- <node name, e.g. prepare-transcript>');
  process.exit(1);
}

process.stdout.write(nodeCode(nodeName));
