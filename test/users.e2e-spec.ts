import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { setupApp } from '../src/setup-app.js';

/** 👤 Santiago — Gestión de usuarios y asignación de roles (solo admin). */
describe('Users (e2e)', () => {
  let app: INestApplication<App>;
  let adminToken: string;
  let adminId: string;
  const http = () => request(app.getHttpServer());

  const login = async (email: string) => {
    const res = await http()
      .post('/api/auth/login')
      .send({ email, password: 'Ecopunto123' })
      .expect(200);
    return res.body as { token: string; user: { id: string } };
  };
  const asAdmin = () => ({ Authorization: `Bearer ${adminToken}` });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = setupApp(moduleRef.createNestApplication());
    await app.init();
    await http().post('/api/seed').expect(200);
    ({
      token: adminToken,
      user: { id: adminId },
    } = await login('admin@ecopunto.co'));
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /users', () => {
    it('pagina con la forma estándar { data, meta }', async () => {
      const res = await http()
        .get('/api/users?page=2&limit=5')
        .set(asAdmin())
        .expect(200);
      expect(res.body.data).toHaveLength(5);
      expect(res.body.meta).toMatchObject({ page: 2, limit: 5 });
      expect(res.body.meta.total).toBeGreaterThanOrEqual(15);
      expect(res.body.data[0].password).toBeUndefined();
      expect(res.body.data[0].twoFactorSecret).toBeUndefined();
    });

    it('filtra por rol y busca por nombre o correo', async () => {
      const operators = await http()
        .get('/api/users?role=operator')
        .set(asAdmin())
        .expect(200);
      expect(
        operators.body.data.every((u: { roles: string[] }) =>
          u.roles.includes('operator'),
        ),
      ).toBe(true);

      const search = await http()
        .get('/api/users?search=VALENTINA')
        .set(asAdmin())
        .expect(200);
      expect(
        search.body.data.map((u: { fullName: string }) => u.fullName),
      ).toEqual(['Valentina Ríos']);
    });

    it('valida los query params (400)', async () => {
      await http().get('/api/users?limit=500').set(asAdmin()).expect(400);
      await http().get('/api/users?role=superheroe').set(asAdmin()).expect(400);
    });

    it('un citizen recibe 403 y sin token 401', async () => {
      const { token } = await login('camila@ecopunto.co');
      await http()
        .get('/api/users')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
      await http().get('/api/users').expect(401);
    });
  });

  describe('roles y estado', () => {
    it('el admin asigna roles y las sesiones viejas del usuario se cierran', async () => {
      const camila = await login('camila@ecopunto.co');

      const res = await http()
        .patch(`/api/users/${camila.user.id}/roles`)
        .set(asAdmin())
        .send({ roles: ['operator', 'citizen'] })
        .expect(200);
      expect(res.body.roles).toEqual(['operator', 'citizen']);

      await http()
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${camila.token}`)
        .expect(401);

      // Con el login nuevo ya puede usar rutas de operador
      const again = await login('camila@ecopunto.co');
      await http()
        .get('/api/users')
        .set('Authorization', `Bearer ${again.token}`)
        .expect(403); // sigue sin ser admin
    });

    it('el admin no puede quitarse su rol admin ni desactivarse', async () => {
      await http()
        .patch(`/api/users/${adminId}/roles`)
        .set(asAdmin())
        .send({ roles: ['citizen'] })
        .expect(400);
      await http()
        .patch(`/api/users/${adminId}/status`)
        .set(asAdmin())
        .send({ isActive: false })
        .expect(400);
    });

    it('desactivar y reactivar un usuario', async () => {
      const andres = (
        await http().get('/api/users?search=andres').set(asAdmin()).expect(200)
      ).body.data[0];

      await http()
        .patch(`/api/users/${andres.id}/status`)
        .set(asAdmin())
        .send({ isActive: false })
        .expect(200);
      await http()
        .post('/api/auth/login')
        .send({ email: andres.email, password: 'Ecopunto123' })
        .expect(401);

      await http()
        .patch(`/api/users/${andres.id}/status`)
        .set(asAdmin())
        .send({ isActive: true })
        .expect(200);
      await login(andres.email);
    });

    it('404 con un id que no existe y 400 con un id inválido', async () => {
      await http()
        .get('/api/users/00000000-0000-4000-8000-000000000000')
        .set(asAdmin())
        .expect(404);
      await http().get('/api/users/no-es-uuid').set(asAdmin()).expect(400);
    });
  });

  describe('PATCH /users/me', () => {
    it('cada usuario edita su nombre y teléfono, y nada más', async () => {
      const { token } = await login('operador2@ecopunto.co');
      const auth = { Authorization: `Bearer ${token}` };

      const res = await http()
        .patch('/api/users/me')
        .set(auth)
        .send({ fullName: 'Operador de Unicentro', phone: '+57 311 222 3344' })
        .expect(200);
      expect(res.body).toMatchObject({
        fullName: 'Operador de Unicentro',
        phone: '+57 311 222 3344',
      });

      // whitelist + forbidNonWhitelisted: no se puede escalar privilegios
      await http()
        .patch('/api/users/me')
        .set(auth)
        .send({ roles: ['admin'] })
        .expect(400);
    });
  });
});
