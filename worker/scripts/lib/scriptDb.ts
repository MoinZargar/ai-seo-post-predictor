// Shared helpers for local Node scripts (migrate, eval, mark-example).
// Not used by the Worker: the Worker connects through Hyperdrive.
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';

/** Load the repo-root .env into process.env (Node 22+). Never prints values. */
export function loadRootEnv(): void {
  const file = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(file)) process.loadEnvFile(file);
}

export function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing ${name} in .env`);
  return v;
}

/**
 * Connect to Postgres with DATABASE_URL.
 * Aiven signs its TLS certificate with its own CA. If DATABASE_CA_CERT points to that CA file
 * (download it from the Aiven console), the certificate is fully verified. Otherwise the
 * connection is still encrypted, but the certificate is not verified.
 * `sslmode=disable` (the local Docker Postgres) turns TLS off.
 */
export async function connectScriptDb(): Promise<pg.Client> {
  loadRootEnv();
  const raw = requireEnv('DATABASE_URL');
  const noSsl = /[?&]sslmode=disable\b/.test(raw);
  const url = raw.replace(/([?&])sslmode=[^&]*&?/, '$1').replace(/[?&]$/, '');
  const caPath = process.env.DATABASE_CA_CERT;
  const ssl = noSsl
    ? false
    : caPath
    ? { ca: fs.readFileSync(caPath, 'utf8'), rejectUnauthorized: true }
    : { rejectUnauthorized: false };
  const client = new pg.Client({ connectionString: url, ssl });
  await client.connect();
  return client;
}

/** Strip connection strings from error messages before printing. */
export function safeError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  return msg.replace(/postgres(ql)?:\/\/\S+/g, '<db-url>');
}
