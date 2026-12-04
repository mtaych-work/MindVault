import { z } from 'zod';
import type { CardVisual } from '../../shared/types.js';

const MAX_CONTENT = 12_000;

/** Checks the content against the rules for each visual kind. */
export const visualSchema = z
  .object({
    kind: z.enum(['mermaid', 'svg', 'image']),
    content: z.string().trim().min(1).max(MAX_CONTENT),
    alt: z.string().trim().max(200).default(''),
  })
  .superRefine((visual, ctx) => {
    if (visual.kind === 'svg' && !/^<svg[\s>][\s\S]*<\/svg>$/i.test(visual.content)) {
      ctx.addIssue({ code: 'custom', message: 'SVG visuals must be a single <svg> element.' });
    }
    if (visual.kind === 'image' && !/^https:\/\/\S+$/.test(visual.content)) {
      ctx.addIssue({ code: 'custom', message: 'Image visuals must be an https URL.' });
    }
  })
  .transform((visual): CardVisual => visual);

/** Returns the visual or null when it is missing or invalid. Used for model output, which should never fail a batch. */
export function parseVisualOrNull(input: unknown): CardVisual | null {
  const parsed = visualSchema.safeParse(input);
  return parsed.success ? parsed.data : null;
}
