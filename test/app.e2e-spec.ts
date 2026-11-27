import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { setupApp } from '../src/setup-app.js';

/**
 * Pruebas de integración (supertest) contra una BD real: ecopunto_test.
 * Requiere Postgres arriba (docker compose up -d). Usa .env.test.
 *
 * Patrón: seed -> login -> usar el token. Copien este archivo como
 * test/<modulo>.e2e-spec.ts para sus módulos.
 */
describe('EcoPunto API (e2e)', () => {
  let app: INestApplication<App>;
  let citizenToken: string;
  let adminToken: string;

  const login = async (email: string) => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password: 'Ecopunto123' })
      .expect(200);
    return res.body.token as string;
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = setupApp(moduleRef.createNestApplication());
    await app.init();

    await request(app.getHttpServer()).post('/api/seed').expect(200);
    citizenToken = await login('camila@ecopunto.co');
    adminToken = await login('admin@ecopunto.co');
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/health -> BD arriba', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/health')
      .expect(200);
    expect(res.body.database).toBe('up');
  });

  describe('Auth', () => {
    it('register crea un citizen y devuelve token', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          fullName: 'Nuevo Usuario',
          email: `nuevo${Date.now()}@test.co`,
          password: 'Abc12345',
        })
        .expect(201);

      expect(res.body.token).toBeDefined();
      expect(res.body.user.roles).toEqual(['citizen']);
      expect(res.body.user.password).toBeUndefined();
    });

    it('register valida la contraseña (400)', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ fullName: 'X Y Z', email: 'malo@test.co', password: '123' })
        .expect(400);
    });

    it('login con contraseña incorrecta -> 401', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'camila@ecopunto.co', password: 'mala' })
        .expect(401);
    });

    it('GET /auth/me sin token -> 401', async () => {
      await request(app.getHttpServer()).get('/api/auth/me').expect(401);
    });

    it('GET /auth/me con token -> usuario', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${citizenToken}`)
        .expect(200);
      expect(res.body.email).toBe('camila@ecopunto.co');
    });
  });

  describe('Autorización por roles', () => {
    it('citizen NO puede listar usuarios (403)', async () => {
      await request(app.getHttpServer())
        .get('/api/users')
        .set('Authorization', `Bearer ${citizenToken}`)
        .expect(403);
    });

    it('admin SÍ pasa el guard de roles', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/users')
        .set('Authorization', `Bearer ${adminToken}`);
      // 501 mientras Santiago implementa findAll; luego cambiar a .expect(200)
      expect([200, 501]).toContain(res.status);
    });
  });
});
