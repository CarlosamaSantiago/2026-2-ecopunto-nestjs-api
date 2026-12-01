import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { setupApp } from '../src/setup-app.js';

/** 👤 Santiago — Autenticación: login, rutas protegidas y logout real. */
describe('Auth (e2e)', () => {
  let app: INestApplication<App>;
  const http = () => request(app.getHttpServer());

  const login = (email: string, password = 'Ecopunto123') =>
    http().post('/api/auth/login').send({ email, password });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = setupApp(moduleRef.createNestApplication());
    await app.init();
    await http().post('/api/seed').expect(200);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('login', () => {
    it('credenciales correctas -> usuario + JWT que abre rutas protegidas', async () => {
      const res = await login('camila@ecopunto.co').expect(200);
      expect(res.body).toEqual({
        user: expect.objectContaining({
          email: 'camila@ecopunto.co',
          roles: ['citizen'],
        }),
        token: expect.any(String),
      });

      const me = await http()
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${res.body.token}`)
        .expect(200);
      expect(me.body.email).toBe('camila@ecopunto.co');
      expect(me.body.password).toBeUndefined();
    });

    it('contraseña incorrecta -> 401 con mensaje genérico', async () => {
      const res = await login('camila@ecopunto.co', 'otra-clave').expect(401);
      expect(res.body.message).toBe('Correo o contraseña incorrectos');
    });

    it('sin token o con token inválido -> 401', async () => {
      await http().get('/api/auth/me').expect(401);
      await http()
        .get('/api/auth/me')
        .set('Authorization', 'Bearer no-es-un-jwt')
        .expect(401);
    });
  });

  describe('logout', () => {
    it('invalida el token en el backend (y en todos los dispositivos)', async () => {
      const phone = (await login('operador@ecopunto.co')).body.token as string;
      const laptop = (await login('operador@ecopunto.co')).body.token as string;

      await http()
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${phone}`)
        .expect(200);

      for (const token of [phone, laptop]) {
        const res = await http()
          .get('/api/auth/me')
          .set('Authorization', `Bearer ${token}`)
          .expect(401);
        expect(res.body.message).toMatch(/Sesión cerrada/);
      }

      // Un login nuevo sí funciona
      const fresh = (await login('operador@ecopunto.co')).body.token as string;
      await http()
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${fresh}`)
        .expect(200);
    });
  });

  it('un usuario desactivado no puede iniciar sesión', async () => {
    const res = await login('inactivo@ecopunto.co').expect(401);
    expect(res.body.message).toBe('Usuario inactivo');
  });
});
