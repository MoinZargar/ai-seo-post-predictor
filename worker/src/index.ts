import { Hono } from 'hono';
import { handlePage } from './consumers/pages';
import { handleRun } from './consumers/runs';
import { handleSearch } from './consumers/search';
import { withDb } from './db';
import type { Env, PageMsg, RunMsg, SearchMsg } from './env';
import { backoffSeconds, errText, RetryLater } from './errors';
import { examplesRoutes } from './routes/examples';
import { testsRoutes } from './routes/tests';

const app = new Hono<{ Bindings: Env }>();

app.get('/api/health', async (c) => {
  await withDb(c.env, (db) => db.query('SELECT 1'));
  return c.json({ ok: true });
});
app.route('/api/tests', testsRoutes);
app.route('/api/examples', examplesRoutes);
app.all('/api/*', (c) => c.json({ error: 'not_found' }, 404));
app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw));

app.onError((err, c) => {
  console.error(JSON.stringify({ ev: 'http_error', path: c.req.path, err: errText(err) }));
  return c.json({ error: 'server_error' }, 500);
});

export default {
  fetch: app.fetch,
  async queue(batch: MessageBatch<unknown>, env: Env): Promise<void> {
    for (const msg of batch.messages) {
      // batch size is 1; the loop is for safety
      try {
        if (batch.queue === 'search-q') await handleSearch(msg as Message<SearchMsg>, env);
        else if (batch.queue === 'pages-q') await handlePage(msg as Message<PageMsg>, env);
        else if (batch.queue === 'runs-q') await handleRun(msg as Message<RunMsg>, env);
        else console.error(JSON.stringify({ ev: 'unknown_queue', queue: batch.queue }));
        msg.ack();
      } catch (err) {
        const delaySeconds = err instanceof RetryLater ? err.seconds : backoffSeconds(msg.attempts);
        console.warn(JSON.stringify({ ev: 'retry', queue: batch.queue, attempts: msg.attempts, delaySeconds, err: errText(err) }));
        msg.retry({ delaySeconds });
      }
    }
  },
} satisfies ExportedHandler<Env>;
