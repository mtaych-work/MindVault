// Shared helpers for the card and lesson visuals. Pure functions, safe for client and server.

const HEX_BY_NAME: Record<string, string> = {
  indigo: "#6366f1",
  purple: "#a855f7",
  emerald: "#10b981",
  rose: "#f43f5e",
  blue: "#3b82f6",
  sky: "#0ea5e9",
  fuchsia: "#d946ef",
  sky: "#0ea5e9",
  fuchsia: "#d946ef",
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

/** Built-in editorial illustrations used when the LLM did not supply a diagram. */
export function builtinIllustration(seed: string, colorName: string | null | undefined): string {
  const c = colorHex(colorName);
  const variant = Array.from(seed).reduce((sum, ch) => (sum * 31 + ch.charCodeAt(0)) >>> 0, 7) % 6;

  if (variant === 0) {
    // A connected idea map.
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${c}" stop-opacity=".2"/><stop offset="1" stop-color="${c}" stop-opacity=".04"/></linearGradient><linearGradient id="tile" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity=".62"/></linearGradient><filter id="shadow" x="-.3" y="-.3" width="1.6" height="1.8"><feDropShadow dx="0" dy="7" stdDeviation="7" flood-color="#102a28" flood-opacity=".16"/></filter></defs>
<rect width="320" height="180" rx="24" fill="url(#bg)"/><circle cx="274" cy="31" r="47" fill="${c}" fill-opacity=".08"/><circle cx="36" cy="153" r="34" fill="#fff" fill-opacity=".46"/>
<path d="M79 94 C115 53 133 53 160 90 S207 126 244 83" fill="none" stroke="${c}" stroke-opacity=".3" stroke-width="3" stroke-dasharray="4 7"/>
<g filter="url(#shadow)"><rect x="44" y="68" width="66" height="54" rx="18" fill="#fff"/><rect x="127" y="48" width="66" height="72" rx="20" fill="url(#tile)"/><rect x="210" y="68" width="66" height="54" rx="18" fill="#fff"/></g>
<g fill="${c}"><circle cx="77" cy="88" r="8"/><path d="M62 107c3-10 27-10 30 0v4H62z"/><circle cx="243" cy="88" r="8"/><path d="M228 107c3-10 27-10 30 0v4h-30z"/></g><path d="m160 70 5 12 13 1-10 8 3 13-11-7-11 7 3-13-10-8 13-1z" fill="#fff"/>
<circle cx="117" cy="46" r="3" fill="${c}"/><circle cx="201" cy="136" r="4" fill="${c}" fill-opacity=".55"/><path d="M272 48v12m-6-6h12" stroke="${c}" stroke-linecap="round" stroke-width="2" stroke-opacity=".6"/>
</svg>`;
  }

  if (variant === 1) {
    // A layered landscape of knowledge.
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${c}" stop-opacity=".19"/><stop offset="1" stop-color="${c}" stop-opacity=".035"/></linearGradient><linearGradient id="page" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity=".72"/></linearGradient><filter id="shadow" x="-.3" y="-.3" width="1.6" height="1.8"><feDropShadow dx="0" dy="7" stdDeviation="7" flood-color="#102a28" flood-opacity=".14"/></filter></defs>
<rect width="320" height="180" rx="24" fill="url(#bg)"/><circle cx="45" cy="38" r="34" fill="#fff" fill-opacity=".38"/><circle cx="281" cy="146" r="51" fill="${c}" fill-opacity=".08"/>
<g filter="url(#shadow)"><rect x="80" y="32" width="160" height="116" rx="20" fill="${c}" fill-opacity=".33" transform="rotate(-8 160 90)"/><rect x="91" y="36" width="156" height="112" rx="20" fill="url(#page)" transform="rotate(5 169 92)"/><rect x="86" y="37" width="156" height="112" rx="20" fill="#fff"/></g>
<rect x="105" y="55" width="36" height="35" rx="11" fill="${c}" fill-opacity=".15"/><path d="m114 74 7-8 7 8v8h-14z" fill="${c}"/><path d="M154 61h67M154 72h51" stroke="${c}" stroke-opacity=".45" stroke-width="5" stroke-linecap="round"/><path d="M106 105h116M106 117h91M106 129h101" stroke="${c}" stroke-opacity=".19" stroke-width="5" stroke-linecap="round"/>
<circle cx="257" cy="43" r="11" fill="${c}"/><path d="m252 43 4 4 7-8" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M61 126v12m-6-6h12" stroke="${c}" stroke-linecap="round" stroke-width="2" stroke-opacity=".6"/>
</svg>`;
  }

  if (variant === 2) {
    // A glowing idea in orbit.
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">
<defs><radialGradient id="bg"><stop stop-color="${c}" stop-opacity=".19"/><stop offset="1" stop-color="${c}" stop-opacity=".035"/></radialGradient><linearGradient id="bulb" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff4c4"/><stop offset="1" stop-color="#ffd58a"/></linearGradient><filter id="glow" x="-.8" y="-.8" width="2.6" height="2.6"><feGaussianBlur stdDeviation="12"/></filter><filter id="shadow" x="-.5" y="-.4" width="2" height="2"><feDropShadow dx="0" dy="7" stdDeviation="6" flood-color="#102a28" flood-opacity=".18"/></filter></defs>
<rect width="320" height="180" rx="24" fill="url(#bg)"/><circle cx="160" cy="83" r="67" fill="${c}" fill-opacity=".13" filter="url(#glow)"/><ellipse cx="160" cy="91" rx="88" ry="62" fill="none" stroke="${c}" stroke-opacity=".2" stroke-width="2" transform="rotate(-18 160 91)"/><ellipse cx="160" cy="91" rx="88" ry="62" fill="none" stroke="${c}" stroke-opacity=".13" stroke-width="2" transform="rotate(32 160 91)"/>
<g filter="url(#shadow)"><path d="M160 39c-24 0-39 18-39 39 0 16 9 26 18 36 5 6 7 12 7 17h28c0-5 2-11 7-17 9-10 18-20 18-36 0-21-15-39-39-39Z" fill="url(#bulb)"/><path d="M145 132h30v8c0 5-4 9-9 9h-12c-5 0-9-4-9-9z" fill="${c}"/><path d="M150 155h20" stroke="${c}" stroke-width="5" stroke-linecap="round"/></g>
<path d="m145 79 11 12 20-22" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="73" cy="72" r="5" fill="${c}"/><circle cx="243" cy="118" r="5" fill="${c}" fill-opacity=".65"/><path d="M101 43v14m-7-7h14m104 64v14m-7-7h14" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-opacity=".65"/>
</svg>`;
  }

  if (variant === 3) {
    // A small data landscape with a rising path.
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${c}" stop-opacity=".18"/><stop offset="1" stop-color="${c}" stop-opacity=".035"/></linearGradient><linearGradient id="bar" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity=".35"/></linearGradient><filter id="shadow" x="-.2" y="-.2" width="1.5" height="1.6"><feDropShadow dx="0" dy="7" stdDeviation="7" flood-color="#102a28" flood-opacity=".13"/></filter></defs>
<rect width="320" height="180" rx="24" fill="url(#bg)"/><circle cx="274" cy="41" r="50" fill="#fff" fill-opacity=".4"/><path d="M35 137H285" stroke="${c}" stroke-opacity=".2" stroke-width="2"/><path d="M35 105H285M35 73H285" stroke="${c}" stroke-opacity=".11" stroke-width="2" stroke-dasharray="3 7"/>
<g filter="url(#shadow)"><rect x="59" y="98" width="34" height="39" rx="11" fill="${c}" fill-opacity=".44"/><rect x="108" y="77" width="34" height="60" rx="11" fill="${c}" fill-opacity=".62"/><rect x="157" y="88" width="34" height="49" rx="11" fill="${c}" fill-opacity=".78"/><rect x="206" y="53" width="34" height="84" rx="11" fill="url(#bar)"/></g>
<path d="m57 84 53-24 48 10 65-37" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="m213 31 13 1-5 12" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="110" cy="60" r="5" fill="#fff" stroke="${c}" stroke-width="3"/><circle cx="158" cy="70" r="5" fill="#fff" stroke="${c}" stroke-width="3"/><circle cx="223" cy="34" r="5" fill="#fff" stroke="${c}" stroke-width="3"/>
</svg>`;
  }

  if (variant === 4) {
    // An abstract constellation of related ideas.
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${c}" stop-opacity=".2"/><stop offset="1" stop-color="${c}" stop-opacity=".035"/></linearGradient><radialGradient id="core"><stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity=".72"/></radialGradient><filter id="shadow" x="-.4" y="-.4" width="1.8" height="1.8"><feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#102a28" flood-opacity=".14"/></filter></defs>
<rect width="320" height="180" rx="24" fill="url(#bg)"/><circle cx="50" cy="35" r="31" fill="#fff" fill-opacity=".38"/><circle cx="278" cy="145" r="48" fill="${c}" fill-opacity=".08"/>
<g stroke="${c}" stroke-opacity=".42" stroke-width="3"><path d="m86 90 51-37 53 27 45-37M86 90l45 48 59-58 45 37M137 53l-6 85M190 80l49 37"/></g>
<g filter="url(#shadow)"><circle cx="86" cy="90" r="18" fill="#fff"/><circle cx="137" cy="53" r="14" fill="${c}" fill-opacity=".55"/><circle cx="190" cy="80" r="22" fill="url(#core)"/><circle cx="235" cy="43" r="14" fill="${c}"/><circle cx="131" cy="138" r="15" fill="${c}" fill-opacity=".72"/><circle cx="235" cy="117" r="18" fill="#fff"/></g>
<path d="m182 80 6-7 6 7-6 8z" fill="${c}"/><circle cx="86" cy="90" r="6" fill="${c}"/><circle cx="235" cy="117" r="6" fill="${c}"/><path d="M274 46v14m-7-7h14" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-opacity=".6"/>
</svg>`;
  }

  // A tactile open book with a bookmark ribbon.
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${c}" stop-opacity=".19"/><stop offset="1" stop-color="${c}" stop-opacity=".035"/></linearGradient><linearGradient id="cover" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity=".65"/></linearGradient><filter id="shadow" x="-.3" y="-.3" width="1.6" height="1.7"><feDropShadow dx="0" dy="8" stdDeviation="8" flood-color="#102a28" flood-opacity=".17"/></filter></defs>
<rect width="320" height="180" rx="24" fill="url(#bg)"/><circle cx="266" cy="37" r="46" fill="#fff" fill-opacity=".42"/><circle cx="46" cy="148" r="31" fill="${c}" fill-opacity=".07"/>
<g filter="url(#shadow)"><path d="M64 56c31-12 62-8 96 8v78c-31-15-63-20-96-8z" fill="#fff"/><path d="M256 56c-31-12-62-8-96 8v78c31-15 63-20 96-8z" fill="#fff"/><path d="M160 64v78" stroke="${c}" stroke-opacity=".24" stroke-width="3"/><path d="M64 56c31-12 62-8 96 8v78c-31-15-63-20-96-8z" fill="none" stroke="${c}" stroke-opacity=".36" stroke-width="3"/><path d="M256 56c-31-12-62-8-96 8v78c31-15 63-20 96-8z" fill="none" stroke="${c}" stroke-opacity=".36" stroke-width="3"/></g>
<path d="M86 76c18-5 38-3 57 5M86 92c18-5 38-3 57 5M86 108c18-5 38-3 57 5M177 81c18-8 38-10 57-5M177 97c18-8 38-10 57-5M177 113c18-8 38-10 57-5" fill="none" stroke="${c}" stroke-opacity=".35" stroke-width="4" stroke-linecap="round"/>
<path d="M210 61v35l-9-7-9 7V65" fill="url(#cover)"/><path d="M269 112v13m-6-6h12" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-opacity=".65"/>
</svg>`;
}
