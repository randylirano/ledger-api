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
    request(app.getHttpServer())
      .post('/accounts')
      .set(AUTH)
      .send(body as object);

  describe('POST /accounts', () => {
    it('creates an account', async () => {
      const res = await post({ name: 'alice', currency: 'USD' }).expect(201);
      expect(res.body).toEqual({
        id: expect.stringMatching(/^[0-9a-f-]{36}$/),
        name: 'alice',
        currency: 'USD',
        allow_negative: false,
        created_at: expect.any(String),
      });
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
    ])('rejects %s with 400 VALIDATION_ERROR', async (_label, body) => {
      const res = await post(body).expect(400);
      expect(res.headers['content-type']).toMatch(/^application\/problem\+json/);
      expect(res.body).toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });
    });

    it('rejects malformed JSON with 400 VALIDATION_ERROR', async () => {
      const res = await request(app.getHttpServer())
        .post('/accounts')
        .set(AUTH)
        .set('Content-Type', 'application/json')
        .send('{"name":')
        .expect(400);
      expect(res.body.code).toBe('VALIDATION_ERROR');
    });

    it.each([
      ['no Authorization header', {}],
      ['a wrong key', { Authorization: 'Bearer wrong-key-0123456789abcdef' }],
      ['a non-Bearer scheme', { Authorization: `Basic ${process.env.API_KEY}` }],
    ])('rejects %s with 401 UNAUTHORIZED and writes nothing', async (_label, headers) => {
      const name = `unauth-${randomUUID()}`;
      const res = await request(app.getHttpServer())
        .post('/accounts')
        .set(headers)
        .send({ name, currency: 'USD' })
        .expect(401);
      expect(res.body.code).toBe('UNAUTHORIZED');

      const { rowCount } = await pool.query(`SELECT 1 FROM accounts WHERE name = $1`, [name]);
      expect(rowCount).toBe(0);
    });
  });

  describe('GET /accounts/:id', () => {
    it('returns the account without auth', async () => {
      const created = await post({ name: 'bob', currency: 'USD' }).expect(201);
      const res = await request(app.getHttpServer())
        .get(`/accounts/${created.body.id}`)
        .expect(200);
      expect(res.body).toEqual(created.body);
    });

    it('returns 404 NOT_FOUND for an unknown id', async () => {
      const res = await request(app.getHttpServer()).get(`/accounts/${randomUUID()}`).expect(404);
      expect(res.headers['content-type']).toMatch(/^application\/problem\+json/);
      expect(res.body.code).toBe('NOT_FOUND');
    });

    it('returns 400 VALIDATION_ERROR for a malformed id', async () => {
      const res = await request(app.getHttpServer()).get('/accounts/not-a-uuid').expect(400);
      expect(res.body.code).toBe('VALIDATION_ERROR');
    });
  });
});
