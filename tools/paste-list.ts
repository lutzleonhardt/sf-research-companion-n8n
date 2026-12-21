import { mkdirSync, writeFileSync } from 'node:fs';
import { CODE, NODE_CONTENTS, fileToCopy, textToPaste } from './node-contents.ts';

const repositoryRoot = new URL('../', import.meta.url);

// Only a Code node needs a generated file; every other source is already the text to paste.
mkdirSync(new URL('build/paste/', repositoryRoot), { recursive: true });
for (const content of NODE_CONTENTS) {
  if (content.nodeType === CODE) {
    writeFileSync(new URL(fileToCopy(content), repositoryRoot), textToPaste(content.file));
  }
}

const fieldColumnWidth = Math.max(...NODE_CONTENTS.map((content) => content.field.length));
const nodeNames = [...new Set(NODE_CONTENTS.map((content) => content.node))];

console.log('For every field: open the file, select all, copy, and paste into the field.\n');
for (const nodeName of nodeNames) {
  console.log(nodeName);
  for (const content of NODE_CONTENTS.filter((entry) => entry.node === nodeName)) {
    console.log(`  ${content.field.padEnd(fieldColumnWidth)}  ${fileToCopy(content)}`);
    if (content.pasteNote !== undefined) {
      console.log(`      ${content.pasteNote}`);
    }
  }
}
