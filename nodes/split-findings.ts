import type { VerificationResult, VerifiedFinding } from './verify-evidence.ts';

/** One row of the data table `sf_findings`: a verified finding and the episode it belongs to. */
export interface FindingRow extends VerifiedFinding {
  guid: string;
  episodeTitle: string;
}

/** The part of n8n's `$` that this node uses; the rules for `$` stand in `verify-evidence.ts`. */
export interface NodeLookup {
  (nodeName: 'Verify Evidence'): { first(): { json: VerificationResult } };
}

/**
 * Turns the one result of `Verify Evidence` into one item per finding. The fields of an item are
 * the columns of `sf_findings`, so `Insert Finding` maps them automatically. The result is read by
 * name: the input comes from `Clear Findings` and holds the rows that node deleted.
 */
export default function splitFindings(_$input: unknown, $: NodeLookup): Array<{ json: FindingRow }> {
  const result = $('Verify Evidence').first().json;
  return result.findings.map((finding) => ({
    json: { guid: result.guid, episodeTitle: result.episodeTitle, ...finding },
  }));
}
