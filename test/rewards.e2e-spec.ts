import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { setupApp } from '../src/setup-app.js';

/** Recompensas (EcoPuntos, cupones, canjes) + notificaciones. */
describe('Rewards & Notifications (e2e)', () => {
  let app: INestApplication<App>;
  let http: ReturnType<typeof request>;
  let camila: string;
  let admin: string;
  let stranger: string;

  type Reward = {
    id: string;
    title: string;
    cost: number;
    stock: number | null;
  };
  let catalog: Reward[];
  const byTitle = (t: string) => catalog.find((r) => r.title === t)!;

  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const login = async (email: string) => {
    const res = await http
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
    http = request(app.getHttpServer());

    await http.post('/api/seed').expect(200);
    camila = await login('camila@ecopunto.co');
    admin = await login('admin@ecopunto.co');
    const reg = await http
      .post('/api/auth/register')
      .send({
        fullName: 'Sin Puntos',
        email: `sinpuntos${Date.now()}@test.co`,
        password: 'Abc12345',
      })
      .expect(201);
    stranger = reg.body.token;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('catálogo', () => {
    it('GET /rewards es público y viene ordenado por costo', async () => {
      const res = await http.get('/api/rewards').expect(200);
      catalog = res.body;
      expect(catalog.length).toBe(6);
      const costs = catalog.map((r) => r.cost);
      expect(costs).toEqual([...costs].sort((a, b) => a - b));
    });
  });

  describe('mis recompensas', () => {
    it('GET /rewards/me sin token -> 401', async () => {
      await http.get('/api/rewards/me').expect(401);
    });

    it('resumen de Camila: saldo, nivel, impacto y contadores', async () => {
      const res = await http
        .get('/api/rewards/me')
        .set(auth(camila))
        .expect(200);
      expect(res.body).toMatchObject({
        ecoPoints: 1250,
        level: {
          name: 'Guardián verde',
          next: 'Héroe del planeta',
          pointsToNext: 250,
        },
        impact: {
          batteries: 20,
          oilLiters: 3,
          electronics: 0,
          waterProtectedLiters: 120_000,
        },
        stats: { pickups: 1, coupons: 0 },
      });
    });

    it('historial paginado, lo más reciente primero', async () => {
      const res = await http
        .get('/api/rewards/me/transactions?limit=1')
        .set(auth(camila))
        .expect(200);
      expect(res.body.meta).toMatchObject({
        total: 2,
        limit: 1,
        totalPages: 2,
      });
      expect(res.body.data[0].type).toBe('PICKUP');
    });
  });

  describe('canjear', () => {
    it('Camila canjea "10% en supermercado": código, saldo y stock', async () => {
      const reward = byTitle('10% en supermercado');
      const res = await http
        .post(`/api/rewards/${reward.id}/redeem`)
        .set(auth(camila))
        .expect(201);
      expect(res.body.code).toMatch(/^ECO-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
      expect(res.body.cost).toBe(500);

      const me = await http
        .get('/api/rewards/me')
        .set(auth(camila))
        .expect(200);
      expect(me.body.ecoPoints).toBe(750);
      expect(me.body.stats.coupons).toBe(1);

      const list = await http.get('/api/rewards').expect(200);
      expect(list.body.find((r: Reward) => r.id === reward.id).stock).toBe(99);
    });

    it('cupón agotado -> 400', async () => {
      await http
        .post(`/api/rewards/${byTitle('Planta nativa para tu casa').id}/redeem`)
        .set(auth(camila))
        .expect(400);
    });

    it('saldo insuficiente -> 400 y no se mueve nada (rollback)', async () => {
      const res = await http
        .post(`/api/rewards/${byTitle('Siembra un árbol').id}/redeem`)
        .set(auth(camila))
        .expect(400);
      expect(res.body.message).toMatch(/EcoPuntos insuficientes/);

      const me = await http
        .get('/api/rewards/me')
        .set(auth(camila))
        .expect(200);
      expect(me.body.ecoPoints).toBe(750);
      const mine = await http
        .get('/api/rewards/me/redemptions')
        .set(auth(camila))
        .expect(200);
      expect(mine.body).toHaveLength(1);
    });

    it('usuario nuevo sin puntos -> 400', async () => {
      await http
        .post(
          `/api/rewards/${byTitle('Bolsa reutilizable EcoPunto').id}/redeem`,
        )
        .set(auth(stranger))
        .expect(400);
    });

    it('cupón inexistente -> 404; id inválido -> 400', async () => {
      await http
        .post('/api/rewards/00000000-0000-4000-8000-000000000000/redeem')
        .set(auth(camila))
        .expect(404);
      await http
        .post('/api/rewards/no-es-uuid/redeem')
        .set(auth(camila))
        .expect(400);
    });
  });

  describe('administración de cupones', () => {
    let createdId: string;

    it('citizen no puede crear -> 403', async () => {
      await http
        .post('/api/rewards')
        .set(auth(camila))
        .send({ title: 'Hack', cost: 1 })
        .expect(403);
    });

    it('admin crea, valida y edita', async () => {
      await http
        .post('/api/rewards')
        .set(auth(admin))
        .send({ title: 'X', cost: -5 })
        .expect(400);

      const res = await http
        .post('/api/rewards')
        .set(auth(admin))
        .send({
          title: 'Helado gratis',
          cost: 350,
          stock: 10,
          icon: 'ice-cream',
        })
        .expect(201);
      createdId = res.body.id;

      const upd = await http
        .patch(`/api/rewards/${createdId}`)
        .set(auth(admin))
        .send({ cost: 400 })
        .expect(200);
      expect(upd.body.cost).toBe(400);
    });

    it('admin desactiva (soft delete) y deja de verse/canjearse', async () => {
      await http
        .delete(`/api/rewards/${createdId}`)
        .set(auth(admin))
        .expect(204);
      const list = await http.get('/api/rewards').expect(200);
      expect(list.body.find((r: Reward) => r.id === createdId)).toBeUndefined();
      await http
        .post(`/api/rewards/${createdId}/redeem`)
        .set(auth(camila))
        .expect(404);
    });

    it('editar o borrar uno inexistente -> 404', async () => {
      const ghost = '00000000-0000-4000-8000-000000000000';
      await http
        .patch(`/api/rewards/${ghost}`)
        .set(auth(admin))
        .send({ cost: 1 })
        .expect(404);
      await http.delete(`/api/rewards/${ghost}`).set(auth(admin)).expect(404);
    });
  });

  describe('notificaciones', () => {
    it('la campanita muestra el canje y cuenta las no leídas', async () => {
      const res = await http
        .get('/api/notifications')
        .set(auth(camila))
        .expect(200);
      expect(res.body.data[0]).toMatchObject({
        type: 'REWARD',
        title: 'Canjeaste tu cupón',
      });

      const count = await http
        .get('/api/notifications/unread-count')
        .set(auth(camila))
        .expect(200);
      expect(count.body.unread).toBe(2); // asignación del seed + canje
    });

    it('marcar una como leída', async () => {
      const list = await http
        .get('/api/notifications')
        .set(auth(camila))
        .expect(200);
      const res = await http
        .patch(`/api/notifications/${list.body.data[0].id}/read`)
        .set(auth(camila))
        .expect(200);
      expect(res.body.isRead).toBe(true);
    });

    it('no puedo marcar la notificación de otro -> 404', async () => {
      const list = await http
        .get('/api/notifications')
        .set(auth(camila))
        .expect(200);
      await http
        .patch(`/api/notifications/${list.body.data[0].id}/read`)
        .set(auth(stranger))
        .expect(404);
    });

    it('marcar todas como leídas deja el contador en 0', async () => {
      const res = await http
        .patch('/api/notifications/read-all')
        .set(auth(camila))
        .expect(200);
      expect(res.body.updated).toBe(1);
      const count = await http
        .get('/api/notifications/unread-count')
        .set(auth(camila))
        .expect(200);
      expect(count.body.unread).toBe(0);
    });
  });
  describe('entregas en punto (drop-offs de Joshua)', () => {
    it('una entrega en punto suma EcoPuntos e impacto en "Mis recompensas"', async () => {
      const before = await http
        .get('/api/rewards/me')
        .set(auth(camila))
        .expect(200);

      const categories = await http.get('/api/waste-categories').expect(200);
      const pilas = categories.body.find(
        (c: { slug: string }) => c.slug === 'pilas',
      );
      const points = await http
        .get('/api/collection-points?category=pilas&limit=1')
        .expect(200);

      await http
        .post(`/api/collection-points/${points.body.data[0].id}/drop-offs`)
        .set(auth(admin))
        .send({
          userEmail: 'camila@ecopunto.co',
          categoryId: pilas.id,
          quantity: 5,
        })
        .expect(201);

      const after = await http
        .get('/api/rewards/me')
        .set(auth(camila))
        .expect(200);
      expect(after.body.ecoPoints).toBe(
        before.body.ecoPoints + pilas.pointsReward,
      );
      expect(after.body.impact.batteries).toBe(
        before.body.impact.batteries + 5,
      );
      expect(after.body.stats.pointsVisited).toBe(
        before.body.stats.pointsVisited + 1,
      );

      const txs = await http
        .get('/api/rewards/me/transactions')
        .set(auth(camila))
        .expect(200);
      expect(txs.body.data[0]).toMatchObject({
        type: 'DROP_OFF',
        amount: pilas.pointsReward,
      });
    });
  });
});
