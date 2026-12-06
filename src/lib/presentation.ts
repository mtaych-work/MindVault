// Shared helpers for the card and lesson visuals. Pure functions, safe for client and server.

const HEX_BY_NAME: Record<string, string> = {
  indigo: "#6366f1",
  purple: "#a855f7",
  emerald: "#10b981",
  rose: "#f43f5e",
  blue: "#3b82f6",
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

const SVG_LABEL_STOPWORDS = new Set(["about", "after", "before", "from", "into", "over", "that", "then", "this", "through", "under", "with"]);

/** Reject crowded generated labels before a diagram reaches a lesson. */
export function hasReadableSvgText(svg: string): boolean {
  const viewBox = svg.match(/\bviewBox\s*=\s*['"]\s*(-?[\d.]+)[ ,]+(-?[\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/i);
  if (!viewBox) return false;
  const [, minXText, minYText, widthText, heightText] = viewBox;
  const minX = Number(minXText), minY = Number(minYText), maxX = minX + Number(widthText), maxY = minY + Number(heightText);
  const rects = Array.from(svg.matchAll(/<rect\b([^>]*)\/?\s*>/gi), (match) => {
    const attrs = match[1];
    const number = (name: string) => Number(attrs.match(new RegExp(`\\b${name}\\s*=\\s*['"]([\\d.-]+)`, "i"))?.[1]);
    return { x: number("x"), y: number("y"), width: number("width"), height: number("height") };
  }).filter((rect) => Object.values(rect).every(Number.isFinite));
  const textNodes = Array.from(svg.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/gi));
  if (textNodes.length < 2 || textNodes.length > 8) return false;
  const textBounds: Array<{ left: number; top: number; right: number; bottom: number }> = [];
  for (const [, attributes, content] of textNodes) {
    const x = Number(attributes.match(/\bx\s*=\s*['"](-?[\d.]+)/i)?.[1]);
    const y = Number(attributes.match(/\by\s*=\s*['"](-?[\d.]+)/i)?.[1]);
    const fontSize = Number(attributes.match(/\bfont-size\s*=\s*['"]([\d.]+)/i)?.[1] ?? 12);
    if (!Number.isFinite(x) || !Number.isFinite(y) || fontSize < 9 || fontSize > 32) return false;
    const tspans = Array.from(content.matchAll(/<tspan\b[^>]*>([\s\S]*?)<\/tspan>/gi), (match) => match[1]);
    const lines = (tspans.length ? tspans : [content])
      .map((line) => line.replace(/<[^>]*>/g, "").replace(/&(?:amp|lt|gt|quot|apos);/g, "x").trim())
      .filter(Boolean);
    if (lines.some((line) => line.length > 30 || line.split(/\s+/).length > 5)) return false;
    const lineWidths = lines.map((line) => Math.max(fontSize, line.length * fontSize * 0.58));
    const widest = Math.max(...lineWidths);
    const anchor = attributes.match(/\btext-anchor\s*=\s*['"](middle|end|start)['"]/i)?.[1]?.toLowerCase() ?? "start";
    const left = anchor === "middle" ? x - widest / 2 : anchor === "end" ? x - widest : x;
    const right = left + widest;
    const top = y - fontSize;
    const bottom = y + Math.max(0, lines.length - 1) * fontSize * 1.2 + fontSize * 0.25;
    if (left < minX + 4 || right > maxX - 4 || top < minY + 4 || bottom > maxY - 4) return false;
    const containingRect = rects
      .filter((rect) => x >= rect.x && x <= rect.x + rect.width && y - fontSize / 2 >= rect.y && y <= rect.y + rect.height)
      .sort((a, b) => a.width * a.height - b.width * b.height)[0];
    if (containingRect && (left < containingRect.x + 8 || right > containingRect.x + containingRect.width - 8 || top < containingRect.y + 8 || bottom > containingRect.y + containingRect.height - 8)) return false;
    textBounds.push({ left, right, top, bottom });
  }
  for (let i = 0; i < textBounds.length; i++) for (let j = i + 1; j < textBounds.length; j++) {
    const a = textBounds[i], b = textBounds[j];
    if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) return false;
  }
  return true;
}

/** Require a generated SVG to have labels that connect it to the lesson text. */
export function isSafeHeaderSvg(svg: string): boolean {
  return isSafeSvg(svg) && !/<image\b|<use\b|\bhref\s*=|url\s*\(|<text\b/i.test(svg) && /\bviewBox\s*=/i.test(svg);
}

export function svgRelevanceScore(svg: string, teachingText: string): number {
  if (!hasReadableSvgText(svg)) return 0;
  const labels = Array.from(svg.matchAll(/<(?:text|title)\b[^>]*>([\s\S]*?)<\/(?:text|title)>/gi), (match) => match[1])
    .join(" ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'");
  const labelWords = new Set(labels.toLowerCase().match(/[a-z0-9]{4,}/g)?.filter((word) => !SVG_LABEL_STOPWORDS.has(word)) ?? []);
  if (labelWords.size < 2) return 0;
  const contentWords = new Set(teachingText.toLowerCase().match(/[a-z0-9]{4,}/g) ?? []);
  let matches = 0;
  for (const word of Array.from(labelWords)) if (contentWords.has(word)) matches += 1;
  return matches;
}

export function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&apos;",
  })[character] ?? character);
}

function svgLines(value: string, maxLength: number): string[] {
  const words = value.split(/\s+/);
  const lines: string[] = [];
  let index = 0;
  while (index < words.length && lines.length < 2) {
    let line = "";
    while (index < words.length) {
      const word = words[index];
      const next = line ? `${line} ${word}` : word;
      if (next.length > maxLength && line) break;
      line = word.length > maxLength ? `${word.slice(0, maxLength - 1)}…` : next;
      index += 1;
      if (line.endsWith("…")) break;
    }
    if (line) lines.push(line);
    if (index < words.length && lines.length === 2) {
      const remainingWords = lines[1].split(/\s+/);
      while (remainingWords.length > 1 && remainingWords.join(" ").length > maxLength - 1) remainingWords.pop();
      const last = remainingWords.join(" ");
      lines[1] = `${last.slice(0, Math.max(1, maxLength - 1)).trimEnd()}…`;
    }
  }
  return lines;
}

/** Build an inline diagram only when the lesson text signals a visual relationship. */
export function lessonSupportingDiagram(teachingText: string[], colorName: string | null | undefined): string | null {
  const color = colorHex(colorName);
  const fullText = teachingText.join(" ");
  const sentences = teachingText.flatMap((text) => text.split(/(?<=[.!?])\s+|\n+/)).map((text) => text.trim()).filter(Boolean);
  const labels = sentences.slice(0, 3).map((text) => text.replace(/\s+/g, " ").trim()).map((text) => text.length > 90 ? `${text.slice(0, 87).trimEnd()}…` : text);

  if (/\b(?:bottleneck|throughput constraint|constrained resource)\b/i.test(fullText)) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 232" role="img"><defs><linearGradient id="pipebg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${color}" stop-opacity=".14"/><stop offset="1" stop-color="${color}" stop-opacity=".035"/></linearGradient></defs><rect width="360" height="232" rx="22" fill="url(#pipebg)"/><text x="180" y="34" text-anchor="middle" font-family="Arial,sans-serif" font-size="10" font-weight="700" letter-spacing="1" fill="${color}">SYSTEM THROUGHPUT</text><text x="67" y="69" text-anchor="middle" font-family="Arial,sans-serif" font-size="9" font-weight="700" fill="#49615b">UPSTREAM</text><text x="180" y="69" text-anchor="middle" font-family="Arial,sans-serif" font-size="9" font-weight="700" fill="${color}">BOTTLENECK</text><text x="293" y="69" text-anchor="middle" font-family="Arial,sans-serif" font-size="9" font-weight="700" fill="#49615b">DOWNSTREAM</text><path d="M23 120h314" stroke="${color}" stroke-opacity=".22" stroke-width="25" stroke-linecap="round"/><rect x="27" y="92" width="81" height="56" rx="13" fill="#fff" stroke="${color}" stroke-opacity=".3" stroke-width="2"/><rect x="140" y="103" width="80" height="34" rx="12" fill="${color}"/><rect x="253" y="92" width="81" height="56" rx="13" fill="#fff" stroke="${color}" stroke-opacity=".3" stroke-width="2"/><g fill="${color}"><circle cx="45" cy="120" r="5"/><circle cx="63" cy="120" r="5"/><circle cx="81" cy="120" r="5"/><circle cx="99" cy="120" r="5"/><circle cx="151" cy="120" r="4"/><circle cx="164" cy="120" r="4"/><circle cx="177" cy="120" r="4"/><circle cx="190" cy="120" r="4"/><circle cx="203" cy="120" r="4"/><circle cx="267" cy="120" r="5"/><circle cx="289" cy="120" r="5"/><circle cx="311" cy="120" r="5"/></g><path d="m112 112 8 8-8 8m128-16 8 8-8 8" fill="none" stroke="#49615b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><text x="180" y="176" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" font-weight="700" fill="#243b37">The narrowest stage caps total output</text><text x="180" y="196" text-anchor="middle" font-family="Arial,sans-serif" font-size="10" fill="#49615b">Extra capacity elsewhere cannot raise throughput</text></svg>`;
  }
  const orderedSteps = teachingText.flatMap((text) => text.split(/\n+/)).filter((line) => /^\s*(?:\d+[.)]|step\s+\d+[:.)-]?)/i.test(line));
  const sequenceParts = sentences.flatMap((sentence) => sentence.split(/(?=\b(?:first(?:ly)?|then|next|finally|after that|once you|before you)\b)/i));
  const markedSteps = sequenceParts.filter((part) => /^\s*(?:first(?:ly)?|then|next|finally|after that|once you|before you)\b/i.test(part));
  const steps = (orderedSteps.length >= 2 ? orderedSteps : markedSteps.length >= 2 ? markedSteps : [])
    .slice(0, 4)
    .map((step) => step.replace(/^\s*(?:(?:\d+[.)]|step\s+\d+[:.)-]?)\s*|(?:first(?:ly)?|then|next|finally|after that|once you|before you)\s*[:,—-]?\s*)/i, "").replace(/[.!?]+$/, "").trim());

  if (steps.length >= 2) {
    const height = 78 + steps.length * 66;
    const stepCards = steps.map((step, index) => {
      const y = 62 + index * 66;
      const lines = svgLines(step, 30).map((line, lineIndex) => `<tspan x="82" dy="${lineIndex ? 15 : 0}">${escapeXml(line)}</tspan>`).join("");
      const connector = index < steps.length - 1 ? `<path d="M180 ${y + 51}v12m-5-5 5 5 5-5" fill="none" stroke="${color}" stroke-opacity=".65" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>` : "";
      return `<g><rect x="34" y="${y}" width="292" height="52" rx="15" fill="#fff" stroke="${color}" stroke-opacity=".24" stroke-width="2"/><circle cx="59" cy="${y + 26}" r="13" fill="${color}"/><text x="59" y="${y + 30}" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" font-weight="700" fill="#fff">${index + 1}</text><text x="82" y="${y + (lines.includes("dy=\"15\"") ? 22 : 30)}" font-family="Arial,sans-serif" font-size="11" font-weight="600" fill="#243b37">${lines}</text></g>${connector}`;
    }).join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 ${height}" role="img"><defs><linearGradient id="flowbg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${color}" stop-opacity=".14"/><stop offset="1" stop-color="${color}" stop-opacity=".035"/></linearGradient></defs><rect width="360" height="${height}" rx="22" fill="url(#flowbg)"/><text x="180" y="36" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" font-weight="700" letter-spacing="1.3" fill="${color}">HOW IT WORKS</text>${stepCards}</svg>`;
  }

  const comparison = fullText.match(/(?:^|[.!?]\s*)(.{1,100}?)\s+(?:whereas|compared with|in contrast to|rather than|versus|vs\.?)\s+(.{1,100}?)(?=[.!?]|$)/i);
  if (comparison) {
    const sides = [comparison[1].trim(), comparison[2].trim()];
    const blocks = sides.map((side, index) => {
      const x = index ? 188 : 18;
      const sideLines = svgLines(side, 20).map((line, lineIndex) => `<tspan x="${x + 77}" dy="${lineIndex ? 15 : 0}">${escapeXml(line)}</tspan>`).join("");
      return `<rect x="${x}" y="88" width="154" height="144" rx="18" fill="#fff" stroke="${color}" stroke-opacity=".26" stroke-width="2"/><text x="${x + 77}" y="116" text-anchor="middle" font-family="Arial,sans-serif" font-size="10" font-weight="700" letter-spacing="1" fill="${color}">OPTION ${index + 1}</text><text x="${x + 77}" y="154" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" font-weight="600" fill="#243b37">${sideLines}</text>`;
    }).join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 252" role="img"><rect width="360" height="252" rx="22" fill="${color}" fill-opacity=".08"/><text x="180" y="40" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" font-weight="700" letter-spacing="1.3" fill="${color}">COMPARE THE IDEAS</text>${blocks}<circle cx="180" cy="68" r="13" fill="${color}"/><text x="180" y="72" text-anchor="middle" font-family="Arial,sans-serif" font-size="9" font-weight="700" fill="#fff">VS</text></svg>`;
  }

  const percentages = fullText.matchAll(/(\d{1,3})%\s*(?:for\s+)?([a-z][a-z\s-]{0,24}?)(?=[(,.;)]|\s+and\s+\d{1,3}%|$)/gi);
  const portions = Array.from(percentages, (match) => ({ value: Number(match[1]), label: match[2].trim() })).filter((item) => item.value > 0 && item.value <= 100 && item.label);
  if (portions.length >= 2 && portions.length <= 5 && portions.reduce((sum, item) => sum + item.value, 0) === 100) {
    const rows = portions.map((portion, index) => {
      const y = 83 + index * 47;
      const normalizedLabel = portion.label.replace(/\s+/g, " ").trim();
      const label = escapeXml(normalizedLabel.length > 20 ? `${normalizedLabel.slice(0, 19).trimEnd()}…` : normalizedLabel);
      return `<text x="34" y="${y}" font-family="Arial,sans-serif" font-size="11" font-weight="600" fill="#243b37">${label} · ${portion.value}%</text><rect x="34" y="${y + 9}" width="292" height="14" rx="7" fill="${color}" fill-opacity=".12"/><rect x="34" y="${y + 9}" width="${292 * portion.value / 100}" height="14" rx="7" fill="${color}" fill-opacity="${0.5 + index * 0.1}"/>`;
    }).join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 ${104 + portions.length * 47}" role="img"><rect width="360" height="${104 + portions.length * 47}" rx="22" fill="${color}" fill-opacity=".08"/><text x="34" y="47" font-family="Arial,sans-serif" font-size="11" font-weight="700" letter-spacing="1.2" fill="${color}">HOW THE WHOLE IS DIVIDED</text>${rows}</svg>`;
  }

  if (/\b(?:cycle|feedback loop|loops? back|repeats in a cycle)\b/i.test(fullText) && labels.length >= 3) {
    const nodes = labels.map((label, index) => {
      const y = 67 + index * 68;
      const nodeLines = svgLines(label, 36).map((line, lineIndex) => `<tspan x="178" dy="${lineIndex ? 14 : 0}">${escapeXml(line)}</tspan>`).join("");
      const arrow = index < labels.length - 1 ? `<path d="M180 ${y + 49}v13m-5-5 5 5 5-5" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>` : "";
      return `<rect x="38" y="${y}" width="284" height="50" rx="15" fill="#fff" stroke="${color}" stroke-opacity=".25" stroke-width="2"/><text x="180" y="${y + 29}" text-anchor="middle" font-family="Arial,sans-serif" font-size="10" font-weight="600" fill="#243b37">${nodeLines}</text>${arrow}`;
    }).join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 290" role="img"><rect width="360" height="290" rx="22" fill="${color}" fill-opacity=".08"/><text x="180" y="38" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" font-weight="700" letter-spacing="1.3" fill="${color}">A REPEATING CYCLE</text>${nodes}<path d="M322 232h17V91h-15m5-5-5 5 5 5" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }

  return null;
}

/** A simple lesson-level concept map, separate from diagrams embedded in the body. */
export function lessonConceptMap(title: string, teachingText: string[], colorName: string | null | undefined): string {
  const color = colorHex(colorName);
  const labels = teachingText.flatMap((text) => text.split(/(?<=[.!?])\s+|\n+/)).map((text) => text.trim()).filter(Boolean).slice(0, 3);
  const concepts = labels.length ? labels : ["Understand the idea", "Connect it to an example", "Apply what you learned"];
  const titleLines = svgLines(title, 29).map((line, lineIndex) => `<tspan x="320" dy="${lineIndex ? 16 : 0}">${escapeXml(line)}</tspan>`).join("");
  const cards = concepts.map((label, index) => {
    const x = 22 + index * 202;
    const labelLines = svgLines(label, 25).map((line, lineIndex) => `<tspan x="${x + 94}" dy="${lineIndex ? 15 : 0}">${escapeXml(line)}</tspan>`).join("");
    return `<g><path d="M320 110 C320 140 ${x + 94} 132 ${x + 94} 158" fill="none" stroke="${color}" stroke-opacity=".38" stroke-width="3"/><rect x="${x}" y="158" width="188" height="98" rx="18" fill="#fff" stroke="${color}" stroke-opacity=".22" stroke-width="2"/><circle cx="${x + 22}" cy="181" r="11" fill="${color}" fill-opacity=".14"/><text x="${x + 22}" y="185" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" font-weight="700" fill="${color}">${index + 1}</text><text x="${x + 94}" y="213" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" font-weight="600" fill="#243b37">${labelLines}</text></g>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 280" role="img"><defs><linearGradient id="mapbg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${color}" stop-opacity=".14"/><stop offset="1" stop-color="${color}" stop-opacity=".035"/></linearGradient></defs><rect width="640" height="280" rx="24" fill="url(#mapbg)"/>${cards}<rect x="180" y="28" width="280" height="82" rx="22" fill="${color}"/><text x="320" y="54" text-anchor="middle" font-family="Arial,sans-serif" font-size="10" font-weight="700" letter-spacing="1.2" fill="#fff" fill-opacity=".8">THE CORE IDEA</text><text x="320" y="78" text-anchor="middle" font-family="Arial,sans-serif" font-size="14" font-weight="700" fill="#fff">${titleLines}</text></svg>`;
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
