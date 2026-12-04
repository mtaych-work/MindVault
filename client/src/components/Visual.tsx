import { useEffect, useId, useState } from 'react';
import DOMPurify from 'dompurify';
import type { CardVisual } from '../../../shared/types';

// Mermaid keeps shared state while rendering, so concurrent render calls corrupt each other.
// Every diagram therefore goes through this queue. Mermaid itself is loaded only when first needed.
let mermaidQueue: Promise<unknown> = Promise.resolve();

function renderMermaid(id: string, source: string): Promise<string> {
  const run = mermaidQueue.then(async () => {
    const { default: mermaid } = await import('mermaid');
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: 'base',
      fontFamily: "'Segoe UI', system-ui, sans-serif",
      fontSize: 16,
      flowchart: { htmlLabels: false, useMaxWidth: true },
      themeVariables: {
        primaryColor: '#fde68a',
        primaryBorderColor: '#f97316',
        primaryTextColor: '#1e1b4b',
        lineColor: '#7c3aed',
      },
    });
    const { svg } = await mermaid.render(id, source);
    return svg;
  });
  mermaidQueue = run.catch(() => undefined);
  return run;
}

function MermaidDiagram({ source, alt }: { source: string; alt: string }) {
  const id = `m${useId().replace(/\W/g, '')}`;
  const [html, setHtml] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    renderMermaid(id, source)
      .then((svg) => {
        if (!cancelled) setHtml(svg);
      })
      .catch(() => {
        // Mermaid leaves a broken render element behind on failure; remove it.
        document.getElementById(`d${id}`)?.remove();
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [id, source]);

  if (failed) return <p className="visual-fallback">Diagram could not be drawn: {alt}</p>;
  if (!html) return <p className="visual-fallback">Drawing diagram…</p>;
  return <div className="visual-svg" role="img" aria-label={alt} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function Visual({ visual }: { visual: CardVisual }) {
  if (visual.kind === 'image') {
    return (
      <figure className="visual">
        <img src={visual.content} alt={visual.alt} loading="lazy" referrerPolicy="no-referrer" />
      </figure>
    );
  }
  if (visual.kind === 'svg') {
    const clean = DOMPurify.sanitize(visual.content, { USE_PROFILES: { svg: true, svgFilters: true } });
    return <figure className="visual visual-svg" role="img" aria-label={visual.alt} dangerouslySetInnerHTML={{ __html: clean }} />;
  }
  return (
    <figure className="visual">
      <MermaidDiagram source={visual.content} alt={visual.alt} />
    </figure>
  );
}
