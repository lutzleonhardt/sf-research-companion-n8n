import { describe, expect, it } from 'vitest';
import splitFindings from '../nodes/split-findings.ts';
import type { NodeLookup } from '../nodes/split-findings.ts';
import type { VerificationResult, VerifiedFinding } from '../nodes/verify-evidence.ts';
import { runNodeCode } from './support/run-node-code.ts';
import { validFinding } from './support/valid-finding.ts';

// A finding as `Verify Evidence` hands it on: the model's fields and the four derived ones.
const verifiedFinding = (findingId: string, question: string): VerifiedFinding => ({
  ...validFinding,
  question,
  findingId,
  timeStartSec: 4.5,
  timeLabel: '0:04',
  speaker: 'Gast',
});

const resultWith = (findings: VerifiedFinding[]): VerificationResult => ({
  guid: 'synthetic-guid',
  episodeTitle: 'Synthetic episode',
  findings,
  keptCount: findings.length,
  droppedCount: 0,
});

// In n8n, `$` is a function: node name in, object with first() out.
const lookupOf = (result: VerificationResult): NodeLookup => () => ({ first: () => ({ json: result }) });

// What `Clear Findings` hands on when the episode was analyzed before: the rows it deleted.
const deletedRows = { all: () => [{ json: { id: 7, guid: 'synthetic-guid', findingId: 'f001' } }] };

const firstFinding = verifiedFinding('f001', 'How does the shield decide which hits it absorbs?');
const secondFinding = verifiedFinding('f002', 'Why does the Amiga version run slower?');

describe('Split Findings', () => {
  it('emits one row per finding, with the episode and the fields of the finding (T4-AC-01)', () => {
    const $ = lookupOf(resultWith([firstFinding, secondFinding]));

    expect(splitFindings(deletedRows, $)).toEqual([
      { json: { guid: 'synthetic-guid', episodeTitle: 'Synthetic episode', ...firstFinding } },
      { json: { guid: 'synthetic-guid', episodeTitle: 'Synthetic episode', ...secondFinding } },
    ]);
  });

  it('emits no row when no finding is kept (T4-AC-03)', () => {
    expect(splitFindings(deletedRows, lookupOf(resultWith([])))).toEqual([]);
  });

  it('returns the same rows when its generated node code runs the way n8n runs it', async () => {
    const $ = lookupOf(resultWith([firstFinding, secondFinding]));

    expect(await runNodeCode('nodes/split-findings.ts', deletedRows, $)).toEqual(
      splitFindings(deletedRows, $),
    );
  });
});
