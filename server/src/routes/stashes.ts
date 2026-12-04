import { Router } from 'express';
import { z } from 'zod';
import { HttpError, parseId } from '../http.js';
import { isUniqueConstraintError, type Store } from '../store.js';

const createSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(500).default(''),
});

export function stashRoutes(store: Store): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json(store.listStashes());
  });

  router.post('/', (req, res) => {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0].message);
    try {
      res.status(201).json(store.createStash(parsed.data.name, parsed.data.description));
    } catch (err) {
      if (isUniqueConstraintError(err)) throw new HttpError(409, 'A stash with that name already exists');
      throw err;
    }
  });

  router.delete('/:id', (req, res) => {
    if (!store.deleteStash(parseId(req.params.id))) throw new HttpError(404, 'Stash not found');
    res.status(204).end();
  });

  return router;
}
