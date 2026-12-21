import { readFileSync } from 'node:fs';
import { Ajv } from 'ajv';
import { describe, expect, it } from 'vitest';
import { validFinding } from './support/valid-finding.ts';

const schemaText = readFileSync(new URL('../schemas/findings-schema.json', import.meta.url), 'utf8');

// Ajv reads the file as JSON Schema. n8n does not use Ajv: its parser converts the schema to zod
// and validates with that. These tests show what the schema says, not what n8n enforces.
// One difference is intended: the schema does not forbid further keys, so Ajv lets them pass,
// while n8n removes them from the result.
const validate = new Ajv().compile(JSON.parse(schemaText));

// Every rejected finding below differs from `validFinding` in exactly one field.
const accepts = (finding: object) => validate({ findings: [finding] });

function withoutField(fieldName: string): object {
  const finding: Record<string, unknown> = { ...validFinding };
  delete finding[fieldName];
  return finding;
}

describe('findings schema', () => {
  it('accepts a finding that has every field with an allowed value (T2-AC-01)', () => {
    expect(accepts(validFinding)).toBe(true);
  });

  it('accepts null for game, platform and version', () => {
    expect(accepts({ ...validFinding, game: null, platform: null, version: null })).toBe(true);
  });

  it('accepts an empty findings list', () => {
    expect(validate({ findings: [] })).toBe(true);
  });

  it('rejects a result without a findings list', () => {
    expect(validate({})).toBe(false);
  });

  it.each(['category', 'kind'])('rejects a finding with an unknown %s (T2-AC-01)', (fieldName) => {
    expect(accepts({ ...validFinding, [fieldName]: 'not_an_allowed_value' })).toBe(false);
  });

  it.each(Object.keys(validFinding))('rejects a finding without %s (T2-AC-01)', (fieldName) => {
    expect(accepts(withoutField(fieldName))).toBe(false);
  });

  it.each(['question', 'quote', 'whyOpen', 'howResearchCouldHelp'])(
    'rejects a finding with an empty %s',
    (fieldName) => {
      expect(accepts({ ...validFinding, [fieldName]: '' })).toBe(false);
    },
  );

  it.each([-1, 2.5, '3'])('rejects %j as a segment index', (segmentIndex) => {
    expect(accepts({ ...validFinding, segmentStart: segmentIndex })).toBe(false);
    expect(accepts({ ...validFinding, segmentEnd: segmentIndex })).toBe(false);
  });

  it('names and requires exactly the fields of the finding type of Verify Evidence', () => {
    const findingSchema = JSON.parse(schemaText).properties.findings.items;
    // The compiler makes `validFinding` name every field of that type and no other.
    const fieldNamesOfType = Object.keys(validFinding).sort();

    expect(Object.keys(findingSchema.properties).sort()).toEqual(fieldNamesOfType);
    expect([...findingSchema.required].sort()).toEqual(fieldNamesOfType);
  });

  it('contains no $ref, which the n8n parser does not support (T2-AC-02)', () => {
    expect(schemaText).not.toContain('$ref');
  });
});
