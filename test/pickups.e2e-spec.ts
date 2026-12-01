import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { addDays, todayInCali } from '../src/pickups/pickups.service.js';
import { setupApp } from '../src/setup-app.js';

/**
 * Flujo de recolecciones: el seed deja a Camila con una recolección entregada
 * y otra agendada (asignada al operador). Aquí la llevamos hasta DELIVERED.
 */
describe('Pickups (e2e)', () => {
  let app: INestApplication<App>;
  let http: ReturnType<typeof request>;
  let camila: string;
  let operator: string;
  let admin: string;
  let stranger: string;
  let scheduledId: string;
  let deliveredId: string;
  let camilaId: string;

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
    operator = await login('operador@ecopunto.co');
    admin = await login('admin@ecopunto.co');
    const reg = await http
      .post('/api/auth/register')
      .send({
        fullName: 'Otro Ciudadano',
        email: `otro${Date.now()}@test.co`,
        password: 'Abc12345',
      })
      .expect(201);
    stranger = reg.body.token;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('consultas', () => {
    it('GET /pickups sin token -> 401', async () => {
      await http.get('/api/pickups').expect(401);
    });

    it('Camila ve sus 2 recolecciones paginadas', async () => {
      const res = await http.get('/api/pickups').set(auth(camila)).expect(200);
      expect(res.body.meta.total).toBe(2);
      const byStatus = Object.fromEntries(
        res.body.data.map((p: { status: string; id: string }) => [
          p.status,
          p.id,
        ]),
      );
      scheduledId = byStatus.SCHEDULED;
      deliveredId = byStatus.DELIVERED;
      expect(scheduledId).toBeDefined();
      expect(deliveredId).toBeDefined();
    });

    it('filtra por estado', async () => {
      const res = await http
        .get('/api/pickups?status=DELIVERED')
        .set(auth(camila))
        .expect(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].pointsAwarded).toBe(100);
    });

    it('estado inválido en el filtro -> 400', async () => {
      await http
        .get('/api/pickups?status=VOLANDO')
        .set(auth(camila))
        .expect(400);
    });

    it('detalle con la línea de tiempo ordenada', async () => {
      const res = await http
        .get(`/api/pickups/${deliveredId}`)
        .set(auth(camila))
        .expect(200);
      camilaId = res.body.user.id;
      expect(
        res.body.statusHistory.map((l: { status: string }) => l.status),
      ).toEqual(['SCHEDULED', 'ON_THE_WAY', 'PICKED_UP', 'DELIVERED']);
      expect(res.body.items).toHaveLength(2);
    });

    it('otro ciudadano no ve la recolección de Camila (404)', async () => {
      await http
        .get(`/api/pickups/${deliveredId}`)
        .set(auth(stranger))
        .expect(404);
    });

    it('el operador ve las asignadas; el admin todas', async () => {
      const op = await http.get('/api/pickups').set(auth(operator)).expect(200);
      expect(op.body.meta.total).toBe(2);
      const ad = await http.get('/api/pickups').set(auth(admin)).expect(200);
      expect(ad.body.meta.total).toBeGreaterThanOrEqual(2);
      // cada recolección dice de quién es (sin datos sensibles)
      const owner = ad.body.data[0].user;
      expect(owner).toMatchObject({
        fullName: expect.any(String),
        email: expect.any(String),
      });
      expect(owner.password).toBeUndefined();
      expect(owner.tokenVersion).toBeUndefined();
    });
  });

  describe('agendar', () => {
    const body = () => ({
      items: [
        {
          categoryId: '00000000-0000-4000-8000-000000000000',
          quantity: 'ONE_BAG',
        },
      ],
      scheduledDate: addDays(todayInCali(), 1),
      timeSlot: '08:00-10:00',
      addressId: '00000000-0000-4000-8000-000000000000',
    });

    it('valida el body (400)', async () => {
      await http
        .post('/api/pickups')
        .set(auth(camila))
        .send({ items: [], timeSlot: '3am' })
        .expect(400);
    });

    it('solo un citizen agenda (operator -> 403)', async () => {
      await http
        .post('/api/pickups')
        .set(auth(operator))
        .send(body())
        .expect(403);
    });

    it('fecha a más de 14 días -> 400', async () => {
      await http
        .post('/api/pickups')
        .set(auth(camila))
        .send({ ...body(), scheduledDate: addDays(todayInCali(), 20) })
        .expect(400);
    });

    describe('con direcciones y categorías reales', () => {
      let addressId: string;
      let addressLine: string;
      let pilasId: string;
      let aceiteId: string;
      const valid = () => ({
        ...body(),
        addressId,
        items: [
          { categoryId: pilasId, quantity: 'ONE_BAG' },
          { categoryId: aceiteId, quantity: 'TWO_THREE_BAGS' },
        ],
        notes: 'Dejar en portería',
      });

      beforeAll(async () => {
        const addresses = await http
          .get('/api/addresses')
          .set(auth(camila))
          .expect(200);
        const main =
          addresses.body.find((a: { isDefault: boolean }) => a.isDefault) ??
          addresses.body[0];
        addressId = main.id;
        addressLine = main.line;

        const categories = await http.get('/api/waste-categories').expect(200);
        const bySlug = (slug: string) =>
          categories.body.find((c: { slug: string }) => c.slug === slug).id;
        pilasId = bySlug('pilas');
        aceiteId = bySlug('aceite');
      });

      it('Camila agenda: 201 con dirección copiada, items, historial y notificación', async () => {
        const res = await http
          .post('/api/pickups')
          .set(auth(camila))
          .send(valid())
          .expect(201);

        expect(res.body).toMatchObject({
          status: 'SCHEDULED',
          addressLine,
          fee: 10000,
          pointsAwarded: 0,
          notes: 'Dejar en portería',
        });
        expect(res.body.items).toHaveLength(2);
        expect(res.body.statusHistory).toHaveLength(1);

        const notifs = await http
          .get('/api/notifications')
          .set(auth(camila))
          .expect(200);
        expect(notifs.body.data[0]).toMatchObject({
          type: 'PICKUP_STATUS',
          title: 'Recolección agendada',
          data: { pickupId: res.body.id },
        });

        // La cancela para no alterar el resto del flujo
        const cancel = await http
          .patch(`/api/pickups/${res.body.id}/cancel`)
          .set(auth(camila))
          .expect(200);
        expect(cancel.body.status).toBe('CANCELLED');
      });

      it('se puede agendar para hoy', async () => {
        const res = await http
          .post('/api/pickups')
          .set(auth(camila))
          .send({ ...valid(), scheduledDate: todayInCali() })
          .expect(201);
        await http
          .patch(`/api/pickups/${res.body.id}/cancel`)
          .set(auth(admin))
          .expect(200);
      });

      it('fecha en el pasado -> 400', async () => {
        await http
          .post('/api/pickups')
          .set(auth(camila))
          .send({ ...valid(), scheduledDate: addDays(todayInCali(), -1) })
          .expect(400);
      });

      it('en la dirección de otra persona -> 404', async () => {
        await http
          .post('/api/pickups')
          .set(auth(stranger))
          .send(valid())
          .expect(404);
      });

      it('categoría inexistente -> 400', async () => {
        await http
          .post('/api/pickups')
          .set(auth(camila))
          .send({ ...valid(), items: body().items })
          .expect(400);
      });

      it('categoría repetida -> 400', async () => {
        const res = await http
          .post('/api/pickups')
          .set(auth(camila))
          .send({
            ...valid(),
            items: [
              { categoryId: pilasId, quantity: 'ONE_BAG' },
              { categoryId: pilasId, quantity: 'MORE_THAN_THREE' },
            ],
          })
          .expect(400);
        expect(res.body.message).toMatch(/No repitas una categoría/);
      });
    });
  });

  describe('reagendar y cancelar', () => {
    it('Camila reagenda la franja', async () => {
      const res = await http
        .patch(`/api/pickups/${scheduledId}`)
        .set(auth(camila))
        .send({ timeSlot: '16:00-18:00' })
        .expect(200);
      expect(res.body.timeSlot).toBe('16:00-18:00');
    });

    it('reagendar sin cambios -> 400', async () => {
      await http
        .patch(`/api/pickups/${scheduledId}`)
        .set(auth(camila))
        .send({})
        .expect(400);
    });

    it('no se puede reagendar una entregada -> 400', async () => {
      await http
        .patch(`/api/pickups/${deliveredId}`)
        .set(auth(camila))
        .send({ timeSlot: '08:00-10:00' })
        .expect(400);
    });

    it('no se puede cancelar una entregada -> 400', async () => {
      await http
        .patch(`/api/pickups/${deliveredId}/cancel`)
        .set(auth(camila))
        .expect(400);
    });

    it('otro ciudadano no puede cancelar -> 404', async () => {
      await http
        .patch(`/api/pickups/${scheduledId}/cancel`)
        .set(auth(stranger))
        .expect(404);
    });
  });

  describe('asignar operador (admin)', () => {
    it('citizen no puede asignar -> 403', async () => {
      await http
        .patch(`/api/pickups/${scheduledId}/assign`)
        .set(auth(camila))
        .send({ operatorId: camilaId })
        .expect(403);
    });

    it('asignar a alguien sin rol operator -> 400', async () => {
      await http
        .patch(`/api/pickups/${scheduledId}/assign`)
        .set(auth(admin))
        .send({ operatorId: camilaId })
        .expect(400);
    });

    it('usuario inexistente -> 404', async () => {
      await http
        .patch(`/api/pickups/${scheduledId}/assign`)
        .set(auth(admin))
        .send({ operatorId: '00000000-0000-4000-8000-000000000000' })
        .expect(404);
    });
  });

  describe('máquina de estados', () => {
    it('citizen no puede cambiar estados -> 403', async () => {
      await http
        .patch(`/api/pickups/${scheduledId}/status`)
        .set(auth(camila))
        .send({ status: 'ON_THE_WAY' })
        .expect(403);
    });

    it('saltarse estados (SCHEDULED -> DELIVERED) -> 400', async () => {
      await http
        .patch(`/api/pickups/${scheduledId}/status`)
        .set(auth(operator))
        .send({ status: 'DELIVERED' })
        .expect(400);
    });

    it('operador: ON_THE_WAY -> PICKED_UP -> DELIVERED y Camila gana 80 EcoPuntos', async () => {
      const before = await http
        .get('/api/rewards/me')
        .set(auth(camila))
        .expect(200);

      for (const status of ['ON_THE_WAY', 'PICKED_UP', 'DELIVERED']) {
        const res = await http
          .patch(`/api/pickups/${scheduledId}/status`)
          .set(auth(operator))
          .send({ status, note: `paso ${status}` })
          .expect(200);
        expect(res.body.status).toBe(status);
      }

      const detail = await http
        .get(`/api/pickups/${scheduledId}`)
        .set(auth(camila))
        .expect(200);
      expect(detail.body.pointsAwarded).toBe(80);
      expect(detail.body.statusHistory).toHaveLength(4);

      const after = await http
        .get('/api/rewards/me')
        .set(auth(camila))
        .expect(200);
      expect(after.body.ecoPoints).toBe(before.body.ecoPoints + 80);

      const txs = await http
        .get('/api/rewards/me/transactions')
        .set(auth(camila))
        .expect(200);
      expect(txs.body.data[0]).toMatchObject({ amount: 80, type: 'PICKUP' });

      const notifs = await http
        .get('/api/notifications')
        .set(auth(camila))
        .expect(200);
      expect(notifs.body.data[0].title).toBe(
        'Tus residuos llegaron a un operador autorizado',
      );
    });

    it('una entregada ya no cambia -> 400', async () => {
      await http
        .patch(`/api/pickups/${scheduledId}/status`)
        .set(auth(admin))
        .send({ status: 'CANCELLED' })
        .expect(400);
    });

    it('no se asigna operador a una finalizada -> 400', async () => {
      await http
        .patch(`/api/pickups/${scheduledId}/assign`)
        .set(auth(admin))
        .send({ operatorId: camilaId })
        .expect(400);
    });
  });
});
