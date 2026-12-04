import express, { type ErrorRequestHandler } from 'express';
import { HttpError } from './http.js';
import { aiRoutes } from './routes/ai.js';
import { cardRoutes } from './routes/cards.js';
import { settingsRoutes } from './routes/settings.js';
import { stashRoutes } from './routes/stashes.js';
import type { Store } from './store.js';

export function createApp(store: Store, exportFile: string | null = null) {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.use('/api/stashes', stashRoutes(store));
  app.use('/api/cards', cardRoutes(store));
  app.use('/api/settings', settingsRoutes(store));
  app.use('/api/ai', aiRoutes(store, exportFile));

  const handleError: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    // Body-parser errors (e.g. malformed JSON) carry an expose flag and a 4xx status.
    if (typeof err === 'object' && err !== null && 'expose' in err && (err as { expose: boolean }).expose) {
      const { status, message } = err as { status: number; message: string };
      res.status(status).json({ error: message });
      return;
    }
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  };
  app.use(handleError);

  return app;
}
