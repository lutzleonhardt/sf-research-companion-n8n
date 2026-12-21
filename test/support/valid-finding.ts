import type { WellFormedFinding } from '../../nodes/verify-evidence.ts';

/**
 * One synthetic finding that keeps the finding type of `Verify Evidence` and the output schema
 * compatible. The compiler checks it against the type: `Required` makes it name every field of
 * the type, and an object literal cannot name any other. The schema tests check it against the
 * schema and compare the field names.
 */
export const validFinding: Required<WellFormedFinding> = {
  game: 'Testspiel',
  platform: 'Amiga',
  version: null,
  category: 'mechanics',
  kind: 'expressed_uncertainty',
  question: 'How does the shield decide which hits it absorbs?',
  quote: 'Wie das Schild genau funktioniert, wissen wir nicht.',
  whyOpen: 'The speakers describe the effect but not the rule behind it.',
  howResearchCouldHelp: 'Reading the damage routine in a disassembly would show the rule.',
  segmentStart: 1,
  segmentEnd: 1,
};
