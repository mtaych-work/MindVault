import { Router } from 'express';
import { z } from 'zod';
import { HttpError, parseId } from '../http.js';
import type { Store } from '../store.js';
import { visualSchema } from '../visual.js';

const listQuerySchema = z.object({
  stashId: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

const createSchema = z.object({
  stashId: z.number().int().positive(),
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().max(5000).default(''),
  sourceUrl: z.url().optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  visual: visualSchema.nullable().optional(),
});

export function cardRoutes(store: Store): Router {
  const router = Router();

  router.get('/', (req, res) => {
    const parsed = listQuerySchema.safeParse(req.query);
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0].message);
    res.json(store.listCards(parsed.data));
  });

  router.post('/', (req, res) => {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0].message);
    if (!store.getStash(parsed.data.stashId)) throw new HttpError(404, 'Stash not found');
    const { sourceUrl, visual, ...rest } = parsed.data;
    res.status(201).json(store.createCard({ ...rest, sourceUrl: sourceUrl ?? null, visual: visual ?? null }));
  });

  router.delete('/:id', (req, res) => {
    if (!store.deleteCard(parseId(req.params.id))) throw new HttpError(404, 'Card not found');
    res.status(204).end();
  });

  return router;
}
