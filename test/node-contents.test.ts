import { describe, expect, it } from 'vitest';
import {
  CODE,
  NODE_CONTENTS,
  OUTPUT_PARSER,
  fileToCopy,
  textToPaste,
} from '../tools/node-contents.ts';

describe('node contents', () => {
  it.each(NODE_CONTENTS)('has text to paste from $file', ({ file }) => {
    const text = textToPaste(file);

    expect(text).not.toBe('');
    expect(text).toBe(text.trimEnd());
  });

  it('points to the generated code for a Code node', () => {
    const code = fileToCopy({
      node: 'Some Code Node',
      nodeType: CODE,
      field: 'JavaScript',
      file: 'nodes/some-code-node.ts',
    });

    expect(code).toBe('build/paste/some-code-node.js');
  });

  it('points to the source itself for a field of another node type', () => {
    const schema = fileToCopy({
      node: 'Some Parser',
      nodeType: OUTPUT_PARSER,
      field: 'Input Schema',
      file: 'schemas/some-parser.json',
    });

    expect(schema).toBe('schemas/some-parser.json');
  });

  it('names every file once', () => {
    const files = NODE_CONTENTS.map((content) => content.file);

    expect(new Set(files).size).toBe(files.length);
  });

  it('names every field of a node once', () => {
    const fields = NODE_CONTENTS.map((content) => `${content.node}: ${content.field}`);

    expect(new Set(fields).size).toBe(fields.length);
  });

  it('fails for a file the list does not name', () => {
    expect(() => textToPaste('prompts/no-such-file.md')).toThrow(
      'No entry for file "prompts/no-such-file.md" in tools/node-contents.ts',
    );
  });
});
