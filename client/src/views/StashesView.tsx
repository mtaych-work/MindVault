import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { Card, FlaggedDraft, Stash } from '../../../shared/types';
import { api, errorMessage } from '../api';
import { CardItem } from '../components/CardItem';
import { FlaggedList } from '../components/FlaggedList';
import { Progress } from '../components/Progress';

export function StashesView() {
  const [stashes, setStashes] = useState<Stash[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [cards, setCards] = useState<Card[]>([]);
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [url, setUrl] = useState('');
  const [manual, setManual] = useState({ title: '', body: '', tags: '' });
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [flagged, setFlagged] = useState<FlaggedDraft[]>([]);
  const [error, setError] = useState<string | null>(null);

  const selected = stashes.find((s) => s.id === selectedId) ?? null;

  const loadStashes = useCallback(async () => {
    try {
      const loaded = await api.stashes();
      setStashes(loaded);
      setSelectedId((current) => current ?? loaded[0]?.id ?? null);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  const loadCards = useCallback(async (stashId: number) => {
    try {
      setCards(await api.cards(stashId));
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    void loadStashes();
  }, [loadStashes]);

  useEffect(() => {
    if (selectedId !== null) void loadCards(selectedId);
    else setCards([]);
  }, [selectedId, loadCards]);

  // Shared busy/error/message handling for every action. A label shows a progress indicator for slow actions.
  const run = async (action: () => Promise<string | void>, label?: string) => {
    setBusy(true);
    setBusyLabel(label ?? null);
    setError(null);
    setMessage(null);
    try {
      const result = await action();
      if (result) setMessage(result);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
      setBusyLabel(null);
    }
  };

  const createStash = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const stash = await api.createStash(newName, newDescription);
      setNewName('');
      setNewDescription('');
      await loadStashes();
      setSelectedId(stash.id);
    });
  };

  const deleteStash = (stash: Stash) => {
    if (!window.confirm(`Delete "${stash.name}" and its ${stash.cardCount} card(s)?`)) return;
    void run(async () => {
      await api.deleteStash(stash.id);
      setSelectedId(null);
      await loadStashes();
    });
  };

  const addFromUrl = (e: FormEvent) => {
    e.preventDefault();
    if (selectedId === null) return;
    setFlagged([]);
    void run(async () => {
      const result = await api.generateCards(url, selectedId);
      setUrl('');
      setFlagged(result.flagged);
      await loadCards(selectedId);
      await loadStashes();
      return `Added ${result.cards.length} card(s) from "${result.sourceTitle}".`;
    }, 'Reading the page, drafting cards and checking them with the reviewer. This can take a minute.');
  };

  const addManual = (e: FormEvent) => {
    e.preventDefault();
    if (selectedId === null) return;
    const tags = manual.tags
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    void run(async () => {
      await api.createCard({ stashId: selectedId, title: manual.title, body: manual.body, tags });
      setManual({ title: '', body: '', tags: '' });
      await loadCards(selectedId);
      await loadStashes();
      return 'Card added.';
    });
  };

  const deleteCard = (id: number) => {
    void run(async () => {
      await api.deleteCard(id);
      if (selectedId !== null) await loadCards(selectedId);
      await loadStashes();
    });
  };

  return (
    <section className="stashes">
      <aside className="panel">
        <h2>Stashes</h2>
        <ul className="stash-list">
          {stashes.map((stash) => (
            <li key={stash.id}>
              <button
                className={stash.id === selectedId ? 'stash active' : 'stash'}
                onClick={() => setSelectedId(stash.id)}
              >
                <span>{stash.name}</span>
                <span className="count">{stash.cardCount}</span>
              </button>
            </li>
          ))}
          {stashes.length === 0 && <li className="muted">No stashes yet.</li>}
        </ul>
        <form onSubmit={createStash} className="stack">
          <input
            placeholder="New stash name"
            value={newName}
            maxLength={80}
            onChange={(e) => setNewName(e.target.value)}
            required
          />
          <input
            placeholder="Description (optional)"
            value={newDescription}
            maxLength={500}
            onChange={(e) => setNewDescription(e.target.value)}
          />
          <button type="submit" disabled={busy || !newName.trim()}>
            Create stash
          </button>
        </form>
      </aside>

      <div className="main">
        {busy && busyLabel && <Progress label={busyLabel} />}
        {error && <p className="error">{error}</p>}
        {message && <p className="success">{message}</p>}
        {flagged.length > 0 && <FlaggedList flagged={flagged} />}

        {selected ? (
          <>
            <header className="stash-header">
              <div>
                <h2>{selected.name}</h2>
                {selected.description && <p className="muted">{selected.description}</p>}
              </div>
              <button className="ghost danger" onClick={() => deleteStash(selected)} disabled={busy}>
                Delete stash
              </button>
            </header>

            <div className="forms">
              <form onSubmit={addFromUrl} className="panel stack">
                <h3>Generate cards from a URL</h3>
                <input
                  type="url"
                  placeholder="https://example.com/article"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  required
                />
                <button type="submit" disabled={busy || !url}>
                  {busy ? 'Working…' : 'Generate with AI'}
                </button>
              </form>

              <form onSubmit={addManual} className="panel stack">
                <h3>Add a card manually</h3>
                <input
                  placeholder="Title"
                  value={manual.title}
                  maxLength={200}
                  onChange={(e) => setManual({ ...manual, title: e.target.value })}
                  required
                />
                <textarea
                  placeholder="Body"
                  value={manual.body}
                  maxLength={5000}
                  onChange={(e) => setManual({ ...manual, body: e.target.value })}
                />
                <input
                  placeholder="Tags, comma separated"
                  value={manual.tags}
                  onChange={(e) => setManual({ ...manual, tags: e.target.value })}
                />
                <button type="submit" disabled={busy || !manual.title.trim()}>
                  Add card
                </button>
              </form>
            </div>

            <div className="grid">
              {cards.map((card) => (
                <CardItem key={card.id} card={card} onDelete={deleteCard} />
              ))}
            </div>
            {cards.length === 0 && <p className="muted">This stash is empty.</p>}
          </>
        ) : (
          <p className="muted">Create a stash to get started.</p>
        )}
      </div>
    </section>
  );
}
