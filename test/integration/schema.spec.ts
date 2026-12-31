import { Pool, PoolClient } from 'pg';
import { createPool } from '../../src/db/pool';

/**
 * Guards the data model: only the tables of slices built so far exist, with the defaults they rely on.
 * Each test runs in a transaction that is rolled back, so no rows leak into the shared test database.
 */
describe('schema', () => {
  let pool: Pool;
  let db: PoolClient;

  beforeAll(() => {
    pool = createPool(process.env.DATABASE_URL);
  });
  afterAll(async () => {
    await pool.end();
  });
  beforeEach(async () => {
    db = await pool.connect();
    await db.query('BEGIN');
  });
  afterEach(async () => {
    await db.query('ROLLBACK');
    db.release();
  });

  it('has only the accounts table', async () => {
    const { rows } = await db.query<{ tablename: string }>(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'pgmigrations'
       ORDER BY tablename`,
    );
    expect(rows.map((r) => r.tablename)).toEqual(['accounts']);
  });

  it('defaults accounts.allow_negative to false and generates uuids', async () => {
    const { rows } = await db.query<{ id: string; allow_negative: boolean }>(
      `INSERT INTO accounts (name, currency) VALUES ('a', 'USD') RETURNING id, allow_negative`,
    );
    expect(rows[0]!.allow_negative).toBe(false);
    expect(rows[0]!.id).toMatch(/^[0-9a-f-]{36}$/);
  });
});
