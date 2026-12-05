// Shared helpers for the card and lesson visuals. Pure functions, safe for client and server.

const HEX_BY_NAME: Record<string, string> = {
  indigo: "#6366f1",
  purple: "#a855f7",
  emerald: "#10b981",
  rose: "#f43f5e",
  blue: "#3b82f6",
  amber: "#f59e0b",
  pink: "#ec4899",
  teal: "#14b8a6",
  orange: "#f97316",
};

export function colorHex(name: string | null | undefined): string {
  return HEX_BY_NAME[name ?? ""] ?? HEX_BY_NAME.indigo;
}

const STOPWORDS = new Set([
  "the", "and", "for", "with", "your", "you", "from", "that", "this", "how",
  "why", "what", "are", "into", "about", "not", "can", "its", "their", "is",
  "of", "to", "in", "on", "a", "an", "or", "by", "at", "as", "be", "it", "when",
]);

/** Tags are derived from the category and the lesson title, so no extra stored data is needed. */
export function deriveTags(categoryName: string, lessonTitle: string): string[] {
  const categoryTag = categoryName.toLowerCase().replace(/[^a-z0-9]+/g, "");
  const words = lessonTitle
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 3 && !STOPWORDS.has(w));
  const keywords = Array.from(new Set(words)).slice(0, 2);
  return [categoryTag, ...keywords].filter(Boolean).slice(0, 3);
}

const MAX_SVG_LENGTH = 12000;

/**
 * Accepts only a single self-contained <svg> element. The SVG is shown through an <img> tag,
 * so scripts would not run anyway; these checks also keep the stored content tidy.
 */
export function isSafeSvg(source: string): boolean {
  const svg = source.trim();
  return (
    svg.length > 0 &&
    svg.length <= MAX_SVG_LENGTH &&
    /^<svg[\s>]/i.test(svg) &&
    /<\/svg>$/i.test(svg) &&
    !/<script|<foreignObject|<!DOCTYPE|<!ENTITY|javascript:|\son[a-z]+\s*=/i.test(svg)
  );
}

export function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Built-in illustrations used when the LLM did not supply a diagram. */
export function builtinIllustration(seed: string, colorName: string | null | undefined): string {
  const c = colorHex(colorName);
  const soft = "#ffffff";
  const variant = Array.from(seed).reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 3;

  if (variant === 0) {
    // Three linked steps.
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">
<rect width="320" height="180" rx="24" fill="${c}" fill-opacity="0.12"/>
<g stroke="${c}" stroke-width="4" stroke-linecap="round" fill="none">
<path d="M92 90 H128"/><path d="M192 90 H228"/></g>
<g fill="${c}"><path d="M120 84 L132 90 L120 96 Z"/><path d="M220 84 L232 90 L220 96 Z"/></g>
<rect x="40" y="62" width="60" height="56" rx="14" fill="${c}"/>
<rect x="130" y="62" width="60" height="56" rx="14" fill="${c}" fill-opacity="0.7"/>
<rect x="220" y="62" width="60" height="56" rx="14" fill="${c}" fill-opacity="0.45"/>
<circle cx="70" cy="90" r="8" fill="${soft}"/><circle cx="160" cy="90" r="8" fill="${soft}"/><circle cx="250" cy="90" r="8" fill="${soft}"/>
</svg>`;
  }

  if (variant === 1) {
    // Stacked layers.
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">
<rect width="320" height="180" rx="24" fill="${c}" fill-opacity="0.12"/>
<rect x="70" y="40" width="180" height="30" rx="10" fill="${c}" fill-opacity="0.45"/>
<rect x="60" y="76" width="200" height="30" rx="10" fill="${c}" fill-opacity="0.7"/>
<rect x="50" y="112" width="220" height="30" rx="10" fill="${c}"/>
<path d="M240 30 L262 30 L262 22" stroke="${c}" stroke-width="4" fill="none" stroke-linecap="round"/>
<circle cx="160" cy="27" r="9" fill="${c}"/>
</svg>`;
  }

  // Lightbulb idea.
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">
<rect width="320" height="180" rx="24" fill="${c}" fill-opacity="0.12"/>
<circle cx="160" cy="84" r="46" fill="${c}"/>
<rect x="142" y="126" width="36" height="22" rx="6" fill="${c}" fill-opacity="0.7"/>
<g stroke="${c}" stroke-width="5" stroke-linecap="round">
<path d="M160 16 V28"/><path d="M96 36 L104 44"/><path d="M224 36 L216 44"/><path d="M74 84 H86"/><path d="M234 84 H246"/></g>
<path d="M146 84 L156 96 L166 84" stroke="${soft}" stroke-width="5" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
</svg>`;
}
