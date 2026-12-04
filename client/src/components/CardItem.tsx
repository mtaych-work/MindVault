import type { Card } from '../../../shared/types';
import { Visual } from './Visual';

interface CardItemProps {
  card: Card;
  stashName?: string;
  onDelete?: (id: number) => void;
}

/** Each stash gets a consistent accent colour so the feed reads as colourful groups. */
const ACCENT_COUNT = 6;

export function CardItem({ card, stashName, onDelete }: CardItemProps) {
  return (
    <article className={`card accent-${card.stashId % ACCENT_COUNT}`}>
      <header className="card-header">
        <h3>{card.title}</h3>
        {onDelete && (
          <button className="ghost danger" onClick={() => onDelete(card.id)} aria-label="Delete card">
            Delete
          </button>
        )}
      </header>
      {card.visual && <Visual visual={card.visual} />}
      {card.body && <p className="card-body">{card.body}</p>}
      <footer className="card-meta">
        {stashName && <span className="pill">{stashName}</span>}
        {card.tags.map((tag) => (
          <span className="tag" key={tag}>
            #{tag}
          </span>
        ))}
        {card.sourceUrl && (
          <a href={card.sourceUrl} target="_blank" rel="noreferrer">
            Source
          </a>
        )}
      </footer>
    </article>
  );
}
