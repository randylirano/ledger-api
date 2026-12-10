import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Pool } from 'pg';
import request from 'supertest';
import { App } from 'supertest/types';
import { createPool } from '../../src/db/pool';
import { createTestApp } from '../helpers/app';

const AUTH = { Authorization: `Bearer ${process.env.API_KEY}` };

describe('accounts', () => {
  let app: INestApplication<App>;
  let pool: Pool;

  beforeAll(async () => {
    app = await createTestApp();
    pool = createPool(process.env.DATABASE_URL);
  });
  afterAll(async () => {
    await pool.end();
    await app.close();
  });

  const post = (body: unknown) =>
    request(app.getHttpServer()).post('/accounts').set(AUTH).send(body as object);

  describe('POST /accounts', () => {
    it('creates an account with a zero balances row', async () => {
      const res = await post({ name: 'alice', currency: 'USD' }).expect(201);
      expect(res.body).toEqual({
        id: expect.stringMatching(/^[0-9a-f-]{36}$/),
        name: 'alice',
        currency: 'USD',
        allow_negative: false,
        balance: 0,
        created_at: expect.any(String),
      });

      const { rows } = await pool.query<{ balance: string }>(
        `SELECT balance FROM balances WHERE account_id = $1`,
        [res.body.id],
      );
      expect(rows).toEqual([{ balance: '0' }]);
    });

    it('accepts allow_negative', async () => {
      const res = await post({ name: 'house', currency: 'EUR', allow_negative: true }).expect(201);
      expect(res.body.allow_negative).toBe(true);
    });

    it.each([
      ['missing name', { currency: 'USD' }],
      ['empty name', { name: '  ', currency: 'USD' }],
      ['missing currency', { name: 'a' }],
      ['lowercase currency', { name: 'a', currency: 'usd' }],
      ['4-letter currency', { name: 'a', currency: 'USDT' }],
      ['string allow_negative', { name: 'a', currency: 'USD', allow_negative: 'true' }],
      ['unknown field', { name: 'a', currency: 'USD', balance: 100 }],
    ])('rejects %s with 400 validation_error', async (_label, body) => {
      const res = await post(body).expect(400);
      expect(res.headers['content-type']).toMatch(/^application\/problem\+json/);
      expect(res.body).toMatchObject({ status: 400, code: 'validation_error' });
    });

    it('rejects malformed JSON with 400 validation_error', async () => {
      const res = await request(app.getHttpServer())
        .post('/accounts')
        .set(AUTH)
        .set('Content-Type', 'application/json')
        .send('{"name":')
        .expect(400);
      expect(res.body.code).toBe('validation_error');
    });

    it.each([
      ['no Authorization header', {}],
      ['a wrong key', { Authorization: 'Bearer wrong-key-0123456789abcdef' }],
      ['a non-Bearer scheme', { Authorization: `Basic ${process.env.API_KEY}` }],
    ])('rejects %s with 401 unauthorized and writes nothing', async (_label, headers) => {
      const name = `unauth-${randomUUID()}`;
      const res = await request(app.getHttpServer())
        .post('/accounts')
        .set(headers)
        .send({ name, currency: 'USD' })
        .expect(401);
      expect(res.body.code).toBe('unauthorized');

      const { rowCount } = await pool.query(`SELECT 1 FROM accounts WHERE name = $1`, [name]);
      expect(rowCount).toBe(0);
    });
  });

  describe('GET /accounts/:id', () => {
    it('returns the account with its current balance, without auth', async () => {
      const created = await post({ name: 'bob', currency: 'USD' }).expect(201);
      const res = await request(app.getHttpServer())
        .get(`/accounts/${created.body.id}`)
        .expect(200);
      expect(res.body).toEqual(created.body);
    });

    it('returns 404 not_found for an unknown id', async () => {
      const res = await request(app.getHttpServer()).get(`/accounts/${randomUUID()}`).expect(404);
      expect(res.headers['content-type']).toMatch(/^application\/problem\+json/);
      expect(res.body.code).toBe('not_found');
    });

    it('returns 400 validation_error for a malformed id', async () => {
      const res = await request(app.getHttpServer()).get('/accounts/not-a-uuid').expect(400);
      expect(res.body.code).toBe('validation_error');
    });

    it('serializes balances beyond 2^53 exactly', async () => {
      const created = await post({ name: 'whale', currency: 'USD' }).expect(201);
      const id = created.body.id as string;
      const big = '9007199254740993'; // 2^53 + 1: a JS number would round it to ...992
      // Writing balances directly breaks invariant 2 on purpose; restore it before the test ends.
      await pool.query(`UPDATE balances SET balance = $2 WHERE account_id = $1`, [id, big]);
      try {
        const res = await request(app.getHttpServer()).get(`/accounts/${id}`).expect(200);
        expect(res.text).toContain(`"balance":${big}`);
      } finally {
        await pool.query(`UPDATE balances SET balance = 0 WHERE account_id = $1`, [id]);
      }
    });
  });
});
