import 'reflect-metadata';
import { ConfigService } from '@nestjs/config';
import { typeOrmConfigFactory } from './database.config.js';
import { validateEnv } from './env.validation.js';

const validEnv = {
  DB_HOST: 'localhost',
  DB_PORT: '5433',
  DB_NAME: 'ecopunto',
  DB_USERNAME: 'postgres',
  DB_PASSWORD: 'postgres',
  JWT_SECRET: 'un-secreto-bien-largo',
};

describe('validateEnv', () => {
  it('acepta un .env válido y convierte tipos', () => {
    const env = validateEnv(validEnv);
    expect(env.DB_PORT).toBe(5433);
    expect(env.PORT).toBe(4000);
    expect(env.NODE_ENV).toBe('development');
  });

  it('explica qué variable falta o está mal', () => {
    expect(() => validateEnv({ ...validEnv, JWT_SECRET: 'corto' })).toThrow(
      /JWT_SECRET/,
    );
    expect(() => validateEnv({})).toThrow(/Variables de entorno inválidas/);
  });

  it('rechaza DB_* vacías (referencia de Railway sin resolver)', () => {
    expect(() => validateEnv({ ...validEnv, DB_HOST: '' })).toThrow(/DB_HOST/);
    expect(() => validateEnv({ ...validEnv, DB_PORT: '' })).toThrow(/DB_PORT/);
    expect(() => validateEnv({ ...validEnv, DB_PASSWORD: '' })).toThrow(
      /DB_PASSWORD/,
    );
  });
});

describe('typeOrmConfigFactory', () => {
  const config = (values: Record<string, string>) =>
    ({ get: (key: string) => values[key] }) as unknown as ConfigService;

  it('lee la conexión del .env', () => {
    const options = typeOrmConfigFactory(
      config({ ...validEnv, DB_SYNC: 'true' }),
    ) as Record<string, unknown>;
    expect(options).toMatchObject({
      type: 'postgres',
      port: 5433,
      synchronize: true,
      ssl: false,
    });
  });

  it('activa SSL para la BD de la nube', () => {
    const options = typeOrmConfigFactory(
      config({ ...validEnv, DB_SSL: 'true' }),
    ) as Record<string, unknown>;
    expect(options.ssl).toEqual({ rejectUnauthorized: false });
    expect(options.synchronize).toBe(false);
  });
});
