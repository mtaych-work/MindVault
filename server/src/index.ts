import path from 'node:path';
import { createApp } from './app.js';
import { GENERATED_CONTENT_FILE } from './export.js';
import { Store } from './store.js';

const port = Number(process.env.PORT ?? 3001);
const dbFile = process.env.DEEPSTASH_DB ?? path.resolve('data', 'deepstash.db');

const store = new Store(dbFile);
const app = createApp(store, GENERATED_CONTENT_FILE);

const server = app.listen(port, () => {
  console.log(`Deepstash API listening on http://localhost:${port} (db: ${dbFile})`);
});

const shutdown = () => {
  server.close(() => {
    store.close();
    process.exit(0);
  });
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
