import { parseEnv } from '../../src/config/env';

const valid = {
  DATABASE_URL: 'postgres://u:p@localhost:5432/db',
  API_KEY: 'x'.repeat(16),
};

describe('parseEnv', () => {
  it('applies defaults', () => {
    const env = parseEnv(valid);
    expect(env.PORT).toBe(3000);
    expect(env.DEMO_MODE).toBe(false);
  });

  it('coerces PORT and DEMO_MODE from strings', () => {
    const env = parseEnv({ ...valid, PORT: '8080', DEMO_MODE: 'true' });
    expect(env.PORT).toBe(8080);
    expect(env.DEMO_MODE).toBe(true);
  });

  it('rejects a missing DATABASE_URL and a short API_KEY', () => {
    expect(() => parseEnv({ API_KEY: 'short' })).toThrow(/DATABASE_URL[\s\S]*API_KEY/);
  });
});
