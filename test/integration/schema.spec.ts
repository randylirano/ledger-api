import { randomUUID } from 'node:crypto';
import { Pool, PoolClient } from 'pg';
import { createPool } from '../../src/db/pool';

/**
 * Guards the data model from docs/SPEC.md: tables exist and the constraints later steps rely on hold.
 * Each test runs in a transaction that is rolled back, so no rows leak into the shared test database
 * (an unbalanced posting left behind would break the global-conservation check).
 */
describe('schema (init migration)', () => {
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

  async function newAccount(): Promise<string> {
    const { rows } = await db.query<{ id: string }>(
      `INSERT INTO accounts (name, currency) VALUES ('schema-test', 'USD') RETURNING id`,
    );
    return rows[0]!.id;
  }

  it('creates the five tables', async () => {
    const { rows } = await db.query<{ tablename: string }>(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'pgmigrations'
       ORDER BY tablename`,
    );
    expect(rows.map((r) => r.tablename)).toEqual([
      'accounts',
      'balances',
      'entries',
      'idempotency_keys',
      'postings',
    ]);
  });

  it('defaults accounts.allow_negative to false and generates uuids', async () => {
    const { rows } = await db.query<{ id: string; allow_negative: boolean }>(
      `INSERT INTO accounts (name, currency) VALUES ('a', 'USD') RETURNING id, allow_negative`,
    );
    expect(rows[0]!.allow_negative).toBe(false);
    expect(rows[0]!.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('rejects a zero-amount posting', async () => {
    const account = await newAccount();
    const { rows } = await db.query<{ id: string }>(
      `INSERT INTO entries DEFAULT VALUES RETURNING id`,
    );
    await expect(
      db.query(
        `INSERT INTO postings (entry_id, account_id, amount, currency) VALUES ($1, $2, 0, 'USD')`,
        [rows[0]!.id, account],
      ),
    ).rejects.toMatchObject({ code: '23514' }); // check_violation
  });

  it('rejects a posting for an unknown account', async () => {
    const { rows } = await db.query<{ id: string }>(
      `INSERT INTO entries DEFAULT VALUES RETURNING id`,
    );
    await expect(
      db.query(
        `INSERT INTO postings (entry_id, account_id, amount, currency) VALUES ($1, $2, 100, 'USD')`,
        [rows[0]!.id, randomUUID()],
      ),
    ).rejects.toMatchObject({ code: '23503' }); // foreign_key_violation
  });

  it('enforces a unique idempotency_key on entries', async () => {
    const key = `ik_${randomUUID()}`;
    await db.query(`INSERT INTO entries (idempotency_key) VALUES ($1)`, [key]);
    await expect(
      db.query(`INSERT INTO entries (idempotency_key) VALUES ($1)`, [key]),
    ).rejects.toMatchObject({
      code: '23505', // unique_violation
    });
  });

  it('stores amounts beyond 2^53 exactly as bigint (returned as string)', async () => {
    const account = await newAccount();
    const { rows: entry } = await db.query<{ id: string }>(
      `INSERT INTO entries DEFAULT VALUES RETURNING id`,
    );
    const big = '9007199254740993'; // 2^53 + 1: not representable as a JS number
    const { rows } = await db.query<{ amount: string }>(
      `INSERT INTO postings (entry_id, account_id, amount, currency) VALUES ($1, $2, $3, 'USD') RETURNING amount`,
      [entry[0]!.id, account, big],
    );
    expect(rows[0]!.amount).toBe(big);
  });

  it('indexes postings by (account_id, id) for keyset pagination', async () => {
    const { rows } = await db.query<{ indexdef: string }>(
      `SELECT indexdef FROM pg_indexes WHERE tablename = 'postings' AND indexdef LIKE '%(account_id, id)%'`,
    );
    expect(rows).toHaveLength(1);
  });
});
