import type { FlaggedDraft } from '../../../shared/types';

export function FlaggedList({ flagged }: { flagged: FlaggedDraft[] }) {
  return (
    <div className="panel stack flagged">
      <h3>
        Held back by the reviewer ({flagged.length}) — not saved
      </h3>
      <ul>
        {flagged.map((item, i) => (
          <li key={`${item.title}-${i}`}>
            <strong>{item.title}</strong>
            <span className="muted"> — {item.reason}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
