import { useEffect, useState, type FormEvent } from 'react';
import type { Card, Stash, TopicCardsResult } from '../../../shared/types';
import { api, errorMessage } from '../api';
import { CardItem } from '../components/CardItem';
import { FlaggedList } from '../components/FlaggedList';
import { Progress } from '../components/Progress';

export function StudioView() {
  const [stashes, setStashes] = useState<Stash[]>([]);
  const [topic, setTopic] = useState('');
  const [stashName, setStashName] = useState('');
  const [count, setCount] = useState(5);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TopicCardsResult | null>(null);

  useEffect(() => {
    api.stashes().then(setStashes).catch((err: unknown) => setError(errorMessage(err)));
  }, []);

  const draft = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const name = stashName.trim() || topic.trim();
      setResult(await api.topicCards({ topic: topic.trim(), stashName: name, count }));
      setStashes(await api.stashes());
      setTopic('');
      setStashName('');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="studio">
      <form onSubmit={draft} className="panel stack">
        <h2>Content Studio</h2>
        <p className="muted">
          Name a topic or a book, and the AI model drafts idea cards from its own knowledge. Cards are saved to the
          stash and written to <code>server/content/generated.json</code>, so they are kept with the project.
        </p>
        <input
          placeholder="Topic or book, e.g. 'Stoic resilience' or 'Range by David Epstein'"
          value={topic}
          maxLength={200}
          onChange={(e) => setTopic(e.target.value)}
          required
        />
        <input
          placeholder="Stash to save into (leave blank to use the topic name)"
          value={stashName}
          maxLength={80}
          list="studio-stashes"
          onChange={(e) => setStashName(e.target.value)}
        />
        <datalist id="studio-stashes">
          {stashes.map((s) => (
            <option key={s.id} value={s.name} />
          ))}
        </datalist>
        <label>
          Number of cards
          <input
            type="number"
            min={1}
            max={10}
            value={count}
            onChange={(e) => setCount(Math.min(10, Math.max(1, Number(e.target.value) || 1)))}
          />
        </label>
        <button type="submit" disabled={busy || topic.trim().length < 2}>
          {busy ? 'Drafting…' : 'Draft cards'}
        </button>
      </form>

      {busy && <Progress label={`Drafting ${count} card(s) and checking them with the reviewer. This can take a minute.`} />}

      {error && <p className="error">{error}</p>}

      {result && (
        <div className="main">
          <p className="success">
            Saved {result.cards.length} card(s) to “{result.stash.name}”
            {result.skipped > 0 && `, skipped ${result.skipped} duplicate(s)`}.
          </p>
          <div className="grid">
            {result.cards.map((card: Card) => (
              <CardItem key={card.id} card={card} stashName={result.stash.name} />
            ))}
          </div>
          {result.flagged.length > 0 && <FlaggedList flagged={result.flagged} />}
        </div>
      )}
    </section>
  );
}
