import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import prepareTranscript from '../nodes/prepare-transcript.ts';
import { runNodeCode } from './support/run-node-code.ts';

function readTranscript(name: string): object[] {
  const file = new URL(`../testdata/transcripts/${name}.json`, import.meta.url);
  return JSON.parse(readFileSync(file, 'utf8'));
}

// `Fetch Transcript` hands a transcript on as one item per entry.
const inputWith = (entries: object[]) => ({ all: () => entries.map((entry) => ({ json: entry })) });

function prepare(fixtureName: string) {
  const items = prepareTranscript(inputWith(readTranscript(fixtureName)));
  expect(items).toHaveLength(1);
  return items[0].json;
}

describe('Prepare Transcript', () => {
  it('numbers the usable entries from 0 in input order and keeps their fields (T1-AC-01)', () => {
    const entries = readTranscript('usable-entries');

    const { segments } = prepare('usable-entries');

    expect(segments).toEqual(entries.map((entry, index) => ({ index, speaker: null, ...entry })));
  });

  it('renders one prompt line per segment, without a speaker part when there is none (T1-AC-02)', () => {
    const { promptText } = prepare('usable-entries');

    expect(promptText.split('\n')).toEqual([
      '[#0 0-4.5] [Host] Willkommen zur synthetischen Folge über Testspiel.',
      '[#1 4.5-12] [Gast] Danke, ich habe das Modul damals selbst gespielt.',
      '[#2 12-18.25] Dieser Eintrag hat keinen Sprecher.',
      '[#3 18.25-3725.5] [Host] Wie das Schild genau funktioniert, wissen wir nicht.',
    ]);
  });

  it('leaves out entries without text or numeric times and keeps the numbering gapless (T1-AC-03)', () => {
    const { segments, promptText } = prepare('unusable-entries');

    expect(segments.map(({ index, text }) => [index, text])).toEqual([
      [0, 'Erster brauchbarer Eintrag.'],
      [1, 'Zweiter brauchbarer Eintrag.'],
      [2, 'Dritter brauchbarer Eintrag.'],
    ]);
    expect(promptText.split('\n')).toHaveLength(3);
  });

  it('fails when no usable entry remains (T1-AC-03)', () => {
    expect(() => prepare('no-usable-entry')).toThrow('Transcript has no usable entry');
  });

  it('returns the same result when its generated node code runs the way n8n runs it', async () => {
    const $input = inputWith(readTranscript('usable-entries'));

    expect(await runNodeCode('nodes/prepare-transcript.ts', $input)).toEqual(prepareTranscript($input));
  });
});
