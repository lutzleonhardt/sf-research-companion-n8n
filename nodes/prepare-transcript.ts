/**
 * A transcript entry as it arrives. Every transcript source is expected to deliver
 * `{ speaker, start, end, text }` with times in seconds, but no field is guaranteed.
 */
interface FetchedEntry {
  speaker?: unknown;
  start?: unknown;
  end?: unknown;
  text?: unknown;
}

interface UsableEntry extends FetchedEntry {
  start: number;
  end: number;
  text: string;
}

/** A usable entry; `index` runs from 0 without gaps in input order. */
export interface Segment {
  index: number;
  start: number;
  end: number;
  speaker: string | null;
  text: string;
}

export interface PreparedTranscript {
  segments: Segment[];
  promptText: string;
}

/** The part of n8n's `$input` that this node uses; `ProxyInput` in the package `n8n-workflow`. */
interface NodeInput {
  all(): Array<{ json: FetchedEntry }>;
}

function isUsable(entry: FetchedEntry): entry is UsableEntry {
  const hasText = typeof entry.text === 'string' && entry.text.trim() !== '';
  return hasText && Number.isFinite(entry.start) && Number.isFinite(entry.end);
}

function speakerOf(entry: FetchedEntry): string | null {
  return typeof entry.speaker === 'string' && entry.speaker !== '' ? entry.speaker : null;
}

function promptLine(segment: Segment): string {
  const speakerPart = segment.speaker ? ` [${segment.speaker}]` : '';
  return `[#${segment.index} ${segment.start}-${segment.end}]${speakerPart} ${segment.text}`;
}

export default function prepareTranscript($input: NodeInput): Array<{ json: PreparedTranscript }> {
  const segments: Segment[] = $input
    .all()
    .map((item) => item.json)
    .filter(isUsable)
    .map((entry, index) => ({
      index,
      start: entry.start,
      end: entry.end,
      speaker: speakerOf(entry),
      text: entry.text,
    }));

  if (segments.length === 0) {
    throw new Error('Transcript has no usable entry');
  }

  return [{ json: { segments, promptText: segments.map(promptLine).join('\n') } }];
}
