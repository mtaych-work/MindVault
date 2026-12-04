import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Card, CardVisual, Stash } from '../../shared/types.js';
import { loadSecretKey } from './secrets.js';

const SCHEMA = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS stashes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS cards (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  stash_id INTEGER NOT NULL REFERENCES stashes(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  source_url TEXT,
  tags TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_cards_stash ON cards(stash_id);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

interface StashRow {
  id: number;
  name: string;
  description: string;
  created_at: string;
  card_count: number;
}

interface CardRow {
  id: number;
  stash_id: number;
  title: string;
  body: string;
  source_url: string | null;
  tags: string;
  visual: string | null;
  created_at: string;
}

const STASH_SELECT = `
  SELECT s.id, s.name, s.description, s.created_at,
    (SELECT COUNT(*) FROM cards c WHERE c.stash_id = s.id) AS card_count
  FROM stashes s`;

const CARD_SELECT = `
  SELECT id, stash_id, title, body, source_url, tags, visual, created_at FROM cards`;

const toStash = (r: StashRow): Stash => ({
  id: r.id,
  name: r.name,
  description: r.description,
  createdAt: r.created_at,
  cardCount: r.card_count,
});

const toCard = (r: CardRow): Card => ({
  id: r.id,
  stashId: r.stash_id,
  title: r.title,
  body: r.body,
  sourceUrl: r.source_url,
  tags: JSON.parse(r.tags) as string[],
  visual: r.visual ? (JSON.parse(r.visual) as CardVisual) : null,
  createdAt: r.created_at,
});

export interface NewCard {
  stashId: number;
  title: string;
  body: string;
  sourceUrl: string | null;
  tags: string[];
  visual?: CardVisual | null;
}

export function isUniqueConstraintError(err: unknown): boolean {
  return err instanceof Error && err.message.includes('UNIQUE constraint failed');
}

export class Store {
  private readonly db: DatabaseSync;
  /** Key used to encrypt secrets (such as the NIM API key) before they are written to the database. */
  readonly secretKey: Buffer;

  constructor(file: string) {
    if (file !== ':memory:') {
      fs.mkdirSync(path.dirname(file), { recursive: true });
    }
    this.secretKey = loadSecretKey(file === ':memory:' ? null : path.join(path.dirname(file), 'secret.key'));
    this.db = new DatabaseSync(file);
    this.db.exec(SCHEMA);
    this.migrate();
  }

  /** Adds columns introduced after a database was first created. */
  private migrate(): void {
    const columns = this.db.prepare('PRAGMA table_info(cards)').all() as unknown as { name: string }[];
    if (!columns.some((c) => c.name === 'visual')) {
      this.db.exec('ALTER TABLE cards ADD COLUMN visual TEXT');
    }
  }

  close(): void {
    this.db.close();
  }

  listStashes(): Stash[] {
    const rows = this.db
      .prepare(`${STASH_SELECT} ORDER BY s.name COLLATE NOCASE`)
      .all() as unknown as StashRow[];
    return rows.map(toStash);
  }

  getStash(id: number): Stash | undefined {
    const row = this.db.prepare(`${STASH_SELECT} WHERE s.id = ?`).get(id) as unknown as StashRow | undefined;
    return row && toStash(row);
  }

  createStash(name: string, description: string): Stash {
    const result = this.db
      .prepare('INSERT INTO stashes (name, description) VALUES (?, ?)')
      .run(name, description);
    return this.getStash(Number(result.lastInsertRowid))!;
  }

  deleteStash(id: number): boolean {
    return Number(this.db.prepare('DELETE FROM stashes WHERE id = ?').run(id).changes) > 0;
  }

  listCards(options: { stashId?: number; limit: number }): Card[] {
    const stashId = options.stashId ?? null;
    const rows = this.db
      .prepare(`${CARD_SELECT} WHERE (? IS NULL OR stash_id = ?) ORDER BY created_at DESC, id DESC LIMIT ?`)
      .all(stashId, stashId, options.limit) as unknown as CardRow[];
    return rows.map(toCard);
  }

  getCard(id: number): Card | undefined {
    const row = this.db.prepare(`${CARD_SELECT} WHERE id = ?`).get(id) as unknown as CardRow | undefined;
    return row && toCard(row);
  }

  createCard(input: NewCard): Card {
    const result = this.db
      .prepare('INSERT INTO cards (stash_id, title, body, source_url, tags, visual) VALUES (?, ?, ?, ?, ?, ?)')
      .run(
        input.stashId,
        input.title,
        input.body,
        input.sourceUrl,
        JSON.stringify(input.tags),
        input.visual ? JSON.stringify(input.visual) : null,
      );
    return this.getCard(Number(result.lastInsertRowid))!;
  }

  setVisualIfMissing(id: number, visual: CardVisual): boolean {
    const result = this.db
      .prepare('UPDATE cards SET visual = ? WHERE id = ? AND visual IS NULL')
      .run(JSON.stringify(visual), id);
    return Number(result.changes) > 0;
  }

  deleteCard(id: number): boolean {
    return Number(this.db.prepare('DELETE FROM cards WHERE id = ?').run(id).changes) > 0;
  }

  getSetting(key: string): string | undefined {
    const row = this.db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
      | { value: string }
      | undefined;
    return row?.value;
  }

  setSetting(key: string, value: string): void {
    this.db
      .prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      .run(key, value);
  }
}
