import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../http.js';
import { getProviderSettings, saveProviderSettings, testConnection } from '../llm.js';
import type { Store } from '../store.js';
import { PROVIDER_PRESETS } from '../../../shared/providers.js';

const settingsSchema = z.object({
  provider: z.enum(['local', 'nim']),
  baseUrl: z.url(),
  model: z.string().trim().min(1).max(200),
  reviewModel: z.string().trim().max(200).optional(),
  apiKey: z.string().trim().max(500).optional(),
});

const testSchema = z.object({
  baseUrl: z.url().optional(),
  apiKey: z.string().trim().max(500).optional(),
});

export function settingsRoutes(store: Store): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json({ settings: getProviderSettings(store), presets: PROVIDER_PRESETS });
  });

  router.put('/', (req, res) => {
    const parsed = settingsSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0].message);
    res.json(saveProviderSettings(store, parsed.data));
  });

  router.post('/test', async (req, res) => {
    const draft = testSchema.safeParse(req.body ?? {});
    if (!draft.success) throw new HttpError(400, draft.error.issues[0].message);
    try {
      const models = await testConnection(store, draft.data);
      res.json({ ok: true, models });
    } catch (err) {
      res.json({ ok: false, error: err instanceof Error ? err.message : 'Connection failed' });
    }
  });

  return router;
}
