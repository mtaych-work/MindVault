const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  '#39': "'",
  nbsp: ' ',
};

function decodeEntities(value: string): string {
  return value.replace(/&(#39|amp|lt|gt|quot|nbsp);/g, (_, name: string) => ENTITIES[name] ?? _);
}

/** Minimal HTML-to-text extraction: enough for article summaries without a parser dependency. */
export async function fetchReadableText(url: string): Promise<{ title: string; text: string }> {
  const response = await fetch(url, {
    headers: { 'User-Agent': 'Deepstash/0.1 (local app)' },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    throw new Error(`Could not fetch the page (HTTP ${response.status}).`);
  }
  const html = await response.text();
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  const title = decodeEntities(titleMatch?.[1]?.trim() ?? '') || url;
  const text = decodeEntities(
    html
      .replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  ).slice(0, 12_000);
  if (!text) {
    throw new Error('No readable text was found on that page.');
  }
  return { title, text };
}
