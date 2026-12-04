import { useCallback, useEffect, useState } from 'react';
import type { Card } from '../../../shared/types';
import { api, errorMessage } from '../api';
import { CardItem } from '../components/CardItem';

export function FeedView() {
  const [cards, setCards] = useState<Card[]>([]);
  const [stashNames, setStashNames] = useState<Record<number, string>>({});
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [loadedCards, stashes] = await Promise.all([api.cards(), api.stashes()]);
      setCards(loadedCards);
      setStashNames(Object.fromEntries(stashes.map((s) => [s.id, s.name])));
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDelete = async (id: number) => {
    try {
      await api.deleteCard(id);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <section>
      <h2>Feed</h2>
      <p className="muted">Your most recent cards across all stashes.</p>
      {error && <p className="error">{error}</p>}
      {cards.length === 0 && !error && <p className="muted">No cards yet. Add some from the Stashes tab.</p>}
      <div className="grid">
        {cards.map((card) => (
          <CardItem key={card.id} card={card} stashName={stashNames[card.stashId]} onDelete={handleDelete} />
        ))}
      </div>
    </section>
  );
}
