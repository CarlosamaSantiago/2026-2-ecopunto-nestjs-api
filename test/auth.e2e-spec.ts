import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { generate } from 'otplib';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { SEED_2FA_SECRET } from '../src/seed/data/seed.data.js';
import { setupApp } from '../src/setup-app.js';

/** 👤 Santiago — Autenticación: login, 2FA (TOTP) y logout real. */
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

  describe('login con 2FA (usuario del seed dosfa@ecopunto.co)', () => {
    it('el login pide el segundo paso y el tempToken no sirve en rutas normales', async () => {
      const res = await login('dosfa@ecopunto.co').expect(200);
      expect(res.body).toEqual({
        requiresTwoFactor: true,
        tempToken: expect.any(String),
      });

      await http()
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${res.body.tempToken}`)
        .expect(401);
    });

    it('código incorrecto -> 401; código correcto -> sesión', async () => {
      const { body } = await login('dosfa@ecopunto.co');

      const bad = await http()
        .post('/api/auth/2fa/verify')
        .send({ tempToken: body.tempToken, code: '000000' })
        .expect(401);
      expect(bad.body.message).toBe('Código de verificación incorrecto');

      const ok = await http()
        .post('/api/auth/2fa/verify')
        .send({
          tempToken: body.tempToken,
          code: await generate({ secret: SEED_2FA_SECRET }),
        })
        .expect(200);
      expect(ok.body.user.email).toBe('dosfa@ecopunto.co');

      const me = await http()
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${ok.body.token}`)
        .expect(200);
      expect(me.body.twoFactorEnabled).toBe(true);
    });

    it('valida el formato del código (400)', async () => {
      const { body } = await login('dosfa@ecopunto.co');
      await http()
        .post('/api/auth/2fa/verify')
        .send({ tempToken: body.tempToken, code: '12ab' })
        .expect(400);
    });
  });

  describe('activar y desactivar 2FA', () => {
    it('setup -> enable -> login en 2 pasos -> disable', async () => {
      const token = (await login('camila@ecopunto.co')).body.token as string;
      const auth = { Authorization: `Bearer ${token}` };

      const setup = await http()
        .post('/api/auth/2fa/setup')
        .set(auth)
        .expect(201);
      expect(setup.body.qrCodeDataUrl).toMatch(/^data:image\/png;base64,/);
      const secret = setup.body.secret as string;

      await http()
        .post('/api/auth/2fa/enable')
        .set(auth)
        .send({ code: '000000' })
        .expect(400);
      await http()
        .post('/api/auth/2fa/enable')
        .set(auth)
        .send({ code: await generate({ secret }) })
        .expect(200, { enabled: true });

      // Con 2FA activo no se puede generar otro QR
      await http().post('/api/auth/2fa/setup').set(auth).expect(400);

      const step1 = await login('camila@ecopunto.co').expect(200);
      expect(step1.body.requiresTwoFactor).toBe(true);

      await http()
        .post('/api/auth/2fa/disable')
        .set(auth)
        .send({ code: await generate({ secret }) })
        .expect(200, { enabled: false });

      const again = await login('camila@ecopunto.co').expect(200);
      expect(again.body.token).toBeDefined();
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
