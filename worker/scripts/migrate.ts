// Applies db/migrations/*.sql in name order. With --seed, then applies db/seed/*.sql.
// Every file is written to be safe to run twice, so this just runs them all each time.
// Usage (repo root): npm run db:migrate   |   npm run db:seed
import fs from 'node:fs';
import path from 'node:path';
import { connectScriptDb, safeError } from './lib/scriptDb';

const root = process.cwd();
const dirs = [path.join(root, 'db', 'migrations')];
if (process.argv.includes('--seed')) dirs.push(path.join(root, 'db', 'seed'));

async function main(): Promise<void> {
  const client = await connectScriptDb();
  try {
    for (const dir of dirs) {
      const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
      for (const file of files) {
        const sql = fs.readFileSync(path.join(dir, file), 'utf8');
        await client.query('BEGIN');
        try {
          await client.query(sql);
          await client.query('COMMIT');
          console.log(`applied ${path.relative(root, path.join(dir, file))}`);
        } catch (e) {
          await client.query('ROLLBACK');
          throw new Error(`${file}: ${safeError(e)}`);
        }
      }
    }
  } finally {
    await client.end();
  }
}

main().catch((e) => {
  console.error('migrate failed:', safeError(e));
  process.exit(1);
});
