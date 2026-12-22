import type { PreparedTranscript, Segment } from './prepare-transcript.ts';

// The values the output schema allows. A Code node cannot import, so they are repeated here.
export const ALLOWED_KINDS = ['explicit_question', 'expressed_uncertainty'];
export const ALLOWED_CATEGORIES = [
  'mechanics',
  'enemy_behavior',
  'technical_implementation',
  'version_differences',
  'bug',
  'puzzle_feasibility',
  'other',
];

const MIN_QUOTE_LENGTH = 8;

/** A finding as the model returned it. No field is guaranteed. */
interface ExtractedFinding {
  game?: unknown;
  platform?: unknown;
  version?: unknown;
  category?: unknown;
  kind?: unknown;
  question?: unknown;
  quote?: unknown;
  whyOpen?: unknown;
  howResearchCouldHelp?: unknown;
  segmentStart?: unknown;
  segmentEnd?: unknown;
}

/** A finding whose fields hold what the evidence check works with. */
export interface WellFormedFinding extends ExtractedFinding {
  category: string;
  kind: string;
  question: string;
  quote: string;
  whyOpen: string;
  howResearchCouldHelp: string;
  segmentStart: number;
  segmentEnd: number;
}

/** A finding whose quote occurs in the segments it cites, with the fields derived from them. */
export interface VerifiedFinding extends WellFormedFinding {
  findingId: string;
  timeStartSec: number;
  timeLabel: string;
  /** Empty when the quote cannot be assigned to one speaker. */
  speaker: string;
}

export interface VerificationResult {
  guid: string;
  episodeTitle: string;
  findings: VerifiedFinding[];
  keptCount: number;
  droppedCount: number;
}

/** The fields of the episode that this node hands on. */
interface Episode {
  guid: string;
  title: string;
}

/** The part of n8n's `$input` that this node uses: the item of `Extract Findings`. */
interface NodeInput {
  first(): { json: { output?: { findings?: unknown } } };
}

/**
 * The part of n8n's `$` that this node uses: the output of another node, by its name.
 * n8n reads these calls from the code text to decide which nodes' data the code gets. The
 * parameter therefore keeps the name `$`, and each name is a string literal in the call.
 */
export interface NodeLookup {
  (nodeName: 'Prepare Transcript'): { first(): { json: PreparedTranscript } };
  (nodeName: 'Has Transcript'): { first(): { json: Episode } };
}

function isNonEmptyText(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

function isOneOf(allowedValues: string[], value: unknown): value is string {
  return typeof value === 'string' && allowedValues.includes(value);
}

function isSegmentIndex(value: unknown, segmentCount: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < segmentCount;
}

function isWellFormed(candidate: unknown, segmentCount: number): candidate is WellFormedFinding {
  if (typeof candidate !== 'object' || candidate === null) {
    return false;
  }

  const finding: ExtractedFinding = candidate;
  const requiredTexts = [finding.question, finding.quote, finding.whyOpen, finding.howResearchCouldHelp];
  return (
    requiredTexts.every(isNonEmptyText) &&
    isOneOf(ALLOWED_KINDS, finding.kind) &&
    isOneOf(ALLOWED_CATEGORIES, finding.category) &&
    isSegmentIndex(finding.segmentStart, segmentCount) &&
    isSegmentIndex(finding.segmentEnd, segmentCount) &&
    finding.segmentStart <= finding.segmentEnd
  );
}

/**
 * Brings a quote and transcript text to one form, so that case, punctuation, the kind of dash
 * and spacing do not count. Letters, digits, apostrophes and hyphens remain.
 */
function normalized(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[–—]/g, '-')
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function citedSegments(finding: WellFormedFinding, segments: Segment[]): Segment[] {
  return segments.slice(finding.segmentStart, finding.segmentEnd + 1);
}

function quoteOccursInCitedSegments(finding: WellFormedFinding, segments: Segment[]): boolean {
  const quote = normalized(finding.quote);
  const citedText = citedSegments(finding, segments)
    .map((segment) => segment.text)
    .join(' ');
  return quote.length >= MIN_QUOTE_LENGTH && normalized(citedText).includes(quote);
}

/** The speaker of the cited segments that hold the whole quote, if they name exactly one. */
function speakerOfQuote(finding: WellFormedFinding, segments: Segment[]): string {
  const quote = normalized(finding.quote);
  const speakers = new Set<string>();
  for (const segment of citedSegments(finding, segments)) {
    if (segment.speaker !== null && normalized(segment.text).includes(quote)) {
      speakers.add(segment.speaker);
    }
  }
  return speakers.size === 1 ? [...speakers][0] : '';
}

/** `m:ss` below one hour and `h:mm:ss` from one hour on; fractions of a second are cut off. */
function timeLabel(seconds: number): string {
  const wholeSeconds = Math.floor(seconds);
  const hours = Math.floor(wholeSeconds / 3600);
  const minutes = Math.floor((wholeSeconds % 3600) / 60);
  const secondsPart = String(wholeSeconds % 60).padStart(2, '0');
  if (hours === 0) {
    return `${minutes}:${secondsPart}`;
  }
  return `${hours}:${String(minutes).padStart(2, '0')}:${secondsPart}`;
}

/** Times and speaker come from the segments, whatever the model supplied under these names. */
function verifiedFinding(
  finding: WellFormedFinding,
  position: number,
  segments: Segment[],
): VerifiedFinding {
  const firstCitedSegment = segments[finding.segmentStart];
  return {
    ...finding,
    findingId: `f${String(position + 1).padStart(3, '0')}`,
    timeStartSec: firstCitedSegment.start,
    timeLabel: timeLabel(firstCitedSegment.start),
    speaker: speakerOfQuote(finding, segments),
  };
}

export default function verifyEvidence(
  $input: NodeInput,
  $: NodeLookup,
): Array<{ json: VerificationResult }> {
  const extracted = $input.first().json.output?.findings;
  if (!Array.isArray(extracted)) {
    throw new Error('Extract Findings handed on no findings list');
  }
  const { segments } = $('Prepare Transcript').first().json;
  const episode = $('Has Transcript').first().json;

  const kept: WellFormedFinding[] = [];
  for (const candidate of extracted) {
    if (isWellFormed(candidate, segments.length) && quoteOccursInCitedSegments(candidate, segments)) {
      kept.push(candidate);
    }
  }
  // Transcript order; findings that start in the same segment keep the model's order.
  kept.sort((first, second) => first.segmentStart - second.segmentStart);

  const result: VerificationResult = {
    guid: episode.guid,
    episodeTitle: episode.title,
    findings: kept.map((finding, position) => verifiedFinding(finding, position, segments)),
    keptCount: kept.length,
    droppedCount: extracted.length - kept.length,
  };
  return [{ json: result }];
}
