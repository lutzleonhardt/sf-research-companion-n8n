import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Segment } from '../nodes/prepare-transcript.ts';
import verifyEvidence, { ALLOWED_CATEGORIES, ALLOWED_KINDS } from '../nodes/verify-evidence.ts';
import type { NodeLookup } from '../nodes/verify-evidence.ts';
import { runNodeCode } from './support/run-node-code.ts';
import { validFinding } from './support/valid-finding.ts';

// A segment that lasts four seconds; no test depends on the end time.
const segmentAt = (index: number, start: number, speaker: string | null, text: string): Segment => ({
  index,
  start,
  end: start + 4,
  speaker,
  text,
});

// A synthetic transcript as `Prepare Transcript` hands it on. Segment 1 holds the quote that
// `validFinding` cites.
const segments: Segment[] = [
  segmentAt(0, 0, 'Host', 'Willkommen zur synthetischen Folge über Testspiel.'),
  segmentAt(1, 4.5, 'Gast', 'Wie das Schild genau funktioniert, wissen wir nicht.'),
  segmentAt(2, 754, 'Host', 'Ob der Endgegner – laut Handbuch „unbesiegbar“ – einen Schwachpunkt hat,'),
  segmentAt(3, 760, 'Gast', 'haben wir nie herausgefunden.'),
  segmentAt(4, 3725.5, null, 'Warum die Amiga-Fassung langsamer läuft, ist unklar.'),
  segmentAt(5, 3731, 'Host', 'Das weiß wirklich niemand.'),
  segmentAt(6, 3735, 'Gast', 'Das weiß wirklich niemand.'),
];

const SPANNING_QUOTE = 'einen Schwachpunkt hat, haben wir nie herausgefunden.';
const INVENTED_QUOTE = 'Der Entwickler hat das Schild nie fertig programmiert.';

const ONE_KEPT = { keptCount: 1, droppedCount: 0 };
const ONE_DROPPED = { keptCount: 0, droppedCount: 1 };

// Differs from `validFinding` only in the quote and the segments it cites.
const findingCiting = (segmentStart: unknown, segmentEnd: unknown, quote: string) => ({
  ...validFinding,
  quote,
  segmentStart,
  segmentEnd,
});

// In n8n, `$` is a function: node name in, object with first() out. The stub answers from a table.
const outputOf: Record<string, object> = {
  'Prepare Transcript': { segments, promptText: '' },
  'Has Transcript': { guid: 'synthetic-guid', title: 'Synthetic episode' },
};
// The assertion is needed because NodeLookup has one signature per node name.
const $ = ((nodeName: string) => ({ first: () => ({ json: outputOf[nodeName] }) })) as NodeLookup;

// `Extract Findings` hands on one item with the findings list under `output`.
const inputWith = (findings: unknown) => ({ first: () => ({ json: { output: { findings } } }) });

function verify(findings: unknown[]) {
  const items = verifyEvidence(inputWith(findings), $);
  expect(items).toHaveLength(1);
  return items[0].json;
}

describe('Verify Evidence', () => {
  it('keeps a finding with its fields when the quote occurs in the cited segment (T3-AC-01)', () => {
    const result = verify([validFinding]);

    expect(result.findings).toHaveLength(1);
    expect(result.findings[0]).toMatchObject(validFinding);
  });

  it.each([
    ['case', 'OB DER ENDGEGNER – LAUT HANDBUCH „UNBESIEGBAR“ – EINEN SCHWACHPUNKT HAT,'],
    ['punctuation', 'Ob der Endgegner – laut Handbuch: „unbesiegbar“ – einen Schwachpunkt hat?'],
    ['typographic quotes', 'Ob der Endgegner – laut Handbuch "unbesiegbar" – einen Schwachpunkt hat,'],
    ['dashes', 'Ob der Endgegner — laut Handbuch „unbesiegbar“ - einen Schwachpunkt hat,'],
    ['whitespace', 'Ob der  Endgegner –\nlaut Handbuch „unbesiegbar“ –   einen Schwachpunkt hat,'],
  ])('keeps a finding whose quote differs from the transcript only in %s (T3-AC-01)', (_name, quote) => {
    expect(verify([findingCiting(2, 2, quote)])).toMatchObject(ONE_KEPT);
  });

  it('keeps a finding whose quote spans several cited segments (T3-AC-01)', () => {
    expect(verify([findingCiting(2, 3, SPANNING_QUOTE)])).toMatchObject(ONE_KEPT);
  });

  it('drops a finding whose quote occurs nowhere in the transcript (T3-AC-02)', () => {
    expect(verify([findingCiting(1, 1, INVENTED_QUOTE)])).toMatchObject(ONE_DROPPED);
  });

  it('drops a finding whose quote occurs only outside the segments it cites (T3-AC-02)', () => {
    expect(verify([findingCiting(2, 3, validFinding.quote)])).toMatchObject(ONE_DROPPED);
  });

  it('drops a finding whose quote is shorter than 8 characters once normalized (T3-AC-02)', () => {
    // Eight characters as written, "nicht" after normalization, which segment 1 contains.
    expect(verify([findingCiting(1, 1, '… nicht.')])).toMatchObject(ONE_DROPPED);
  });

  // Every pair but the first two would reach segment 1 if the node used it without checking.
  it.each<[string, unknown, unknown]>([
    ['a start after the end', 1, 0],
    ['a negative start', -1, 1],
    ['an end beyond the last segment', 1, 7],
    ['a fractional index', 1, 1.5],
    ['an index as text', '1', '1'],
  ])('drops a finding with %s (T3-AC-02)', (_case, segmentStart, segmentEnd) => {
    const finding = findingCiting(segmentStart, segmentEnd, validFinding.quote);

    expect(verify([finding])).toMatchObject(ONE_DROPPED);
  });

  it.each(['question', 'quote', 'whyOpen', 'howResearchCouldHelp'])(
    'drops a finding with an empty %s (T3-AC-02)',
    (fieldName) => {
      expect(verify([{ ...validFinding, [fieldName]: '' }])).toMatchObject(ONE_DROPPED);
    },
  );

  it('treats a text field that holds only whitespace as empty', () => {
    expect(verify([{ ...validFinding, whyOpen: ' \n ' }])).toMatchObject(ONE_DROPPED);
  });

  it.each(['kind', 'category'])(
    'drops a finding whose %s is not an allowed value (T3-AC-02)',
    (fieldName) => {
      const finding = { ...validFinding, [fieldName]: 'not_an_allowed_value' };

      expect(verify([finding])).toMatchObject(ONE_DROPPED);
    },
  );

  it('drops an entry that is not an object', () => {
    expect(verify([null, 'a finding as text'])).toMatchObject({ keptCount: 0, droppedCount: 2 });
  });

  it('derives ID, time and speaker from the segments, whatever the model supplied (T3-AC-03)', () => {
    const withModelValues = {
      ...validFinding,
      findingId: 'x9',
      timeStartSec: 999,
      timeLabel: '16:39',
      speaker: 'Model',
    };

    const [finding] = verify([withModelValues]).findings;

    expect(finding).toMatchObject({
      findingId: 'f001',
      timeStartSec: 4.5,
      timeLabel: '0:04',
      speaker: 'Gast',
    });
  });

  it.each([
    [1, 4.5, '0:04'],
    [2, 754, '12:34'],
    [4, 3725.5, '1:02:05'],
  ])('labels the start of segment %i, %f seconds, as %s (T3-AC-03)', (segmentIndex, start, label) => {
    const quote = segments[segmentIndex].text;

    const [finding] = verify([findingCiting(segmentIndex, segmentIndex, quote)]).findings;

    expect(finding).toMatchObject({ timeStartSec: start, timeLabel: label });
  });

  it('takes time from the first cited segment and speaker from the one with the quote (T3-AC-03)', () => {
    const [finding] = verify([findingCiting(0, 1, validFinding.quote)]).findings;

    expect(finding).toMatchObject({ timeStartSec: 0, timeLabel: '0:00', speaker: 'Gast' });
  });

  it.each([
    ['spans segments of two speakers', findingCiting(2, 3, SPANNING_QUOTE)],
    ['occurs in segments of two speakers', findingCiting(5, 6, 'Das weiß wirklich niemand.')],
    ['stands in a segment without a speaker', findingCiting(4, 4, 'Warum die Amiga-Fassung langsamer')],
  ])('leaves the speaker empty when the quote %s (T3-AC-03)', (_case, finding) => {
    expect(verify([finding]).findings[0].speaker).toBe('');
  });

  it('numbers the kept findings in transcript order and counts kept and dropped (T3-AC-04)', () => {
    const laterFinding = findingCiting(4, 4, 'Warum die Amiga-Fassung langsamer läuft');
    const inventedFinding = findingCiting(0, 0, INVENTED_QUOTE);

    const result = verify([laterFinding, inventedFinding, validFinding]);

    expect(result.findings.map((finding) => [finding.findingId, finding.segmentStart])).toEqual([
      ['f001', 1],
      ['f002', 4],
    ]);
    expect(result).toMatchObject({ keptCount: 2, droppedCount: 1 });
  });

  it('returns one result with count 0 when no finding is kept (T3-AC-04)', () => {
    expect(verify([findingCiting(0, 0, INVENTED_QUOTE)])).toEqual({
      guid: 'synthetic-guid',
      episodeTitle: 'Synthetic episode',
      findings: [],
      keptCount: 0,
      droppedCount: 1,
    });
    expect(verify([])).toMatchObject({ findings: [], keptCount: 0, droppedCount: 0 });
  });

  it('allows the kinds and categories that the output schema allows (T3-AC-05)', () => {
    const schemaFile = new URL('../schemas/findings-schema.json', import.meta.url);
    const schema = JSON.parse(readFileSync(schemaFile, 'utf8'));
    const findingProperties = schema.properties.findings.items.properties;

    expect(ALLOWED_KINDS).toEqual(findingProperties.kind.enum);
    expect(ALLOWED_CATEGORIES).toEqual(findingProperties.category.enum);
  });

  it('fails when Extract Findings hands on no findings list', () => {
    expect(() => verifyEvidence(inputWith(undefined), $)).toThrow(
      'Extract Findings handed on no findings list',
    );
  });

  it('returns the same result when its generated node code runs the way n8n runs it', async () => {
    const inventedFinding = findingCiting(1, 1, INVENTED_QUOTE);
    const $input = inputWith([findingCiting(2, 3, SPANNING_QUOTE), inventedFinding, validFinding]);

    expect(await runNodeCode('nodes/verify-evidence.ts', $input, $)).toEqual(verifyEvidence($input, $));
  });
});
