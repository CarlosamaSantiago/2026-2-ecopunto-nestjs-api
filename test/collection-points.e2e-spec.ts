import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { setupApp } from '../src/setup-app.js';

/**
 * Categorías, puntos (recomendador, CRUD, sello) y drop-offs.
 * El seed deja 20 puntos en Cali; "EcoAcopio San Fernando" lo opera
 * operador@ecopunto.co y recibe pilas y aceite.
 */
describe('Waste categories + Collection points (e2e)', () => {
  let app: INestApplication<App>;
  let http: ReturnType<typeof request>;
  let admin: string;
  let operator: string;
  let camila: string;
  let categories: Record<string, string>;
  let sanFernandoId: string;
  let unicentroId: string;

  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const login = async (email: string) => {
    const res = await http
      .post('/api/auth/login')
      .send({ email, password: 'Ecopunto123' })
      .expect(200);
    return res.body.token as string;
  };
  const pointByName = async (name: string) => {
    const res = await http
      .get('/api/collection-points')
      .query({ search: name, limit: 1 })
      .expect(200);
    return res.body.data[0].id as string;
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = setupApp(moduleRef.createNestApplication());
    await app.init();
    http = request(app.getHttpServer());

    await http.post('/api/seed').expect(200);
    [admin, operator, camila] = await Promise.all([
      login('admin@ecopunto.co'),
      login('operador@ecopunto.co'),
      login('camila@ecopunto.co'),
    ]);
    const cats = await http.get('/api/waste-categories').expect(200);
    categories = Object.fromEntries(
      cats.body.map((c: { slug: string; id: string }) => [c.slug, c.id]),
    );
    sanFernandoId = await pointByName('San Fernando');
    unicentroId = await pointByName('Unicentro');
  });

  afterAll(async () => {
    await app.close();
  });

  // ---------------------------------------------------------------------------
  describe('waste-categories', () => {
    it('lista las 3 categorías activas', async () => {
      expect(Object.keys(categories).sort()).toEqual([
        'aceite',
        'electronicos',
        'pilas',
      ]);
    });

    it('busca por slug y por id; 404 si no existe', async () => {
      const bySlug = await http.get('/api/waste-categories/pilas').expect(200);
      expect(bySlug.body.id).toBe(categories.pilas);
      await http.get(`/api/waste-categories/${categories.pilas}`).expect(200);
      await http.get('/api/waste-categories/vidrio').expect(404);
    });

    it('citizen no puede crear (403); admin sí, slug repetido 409', async () => {
      const body = {
        slug: 'vidrio',
        name: 'Vidrio',
        description: 'Botellas y frascos',
        deliveryInstructions: 'Limpios y sin tapa',
        icon: 'wine',
        pointsReward: 20,
      };
      await http
        .post('/api/waste-categories')
        .set(auth(camila))
        .send(body)
        .expect(403);
      const created = await http
        .post('/api/waste-categories')
        .set(auth(admin))
        .send(body)
        .expect(201);
      await http
        .post('/api/waste-categories')
        .set(auth(admin))
        .send(body)
        .expect(409);

      await http
        .patch(`/api/waste-categories/${created.body.id}`)
        .set(auth(admin))
        .send({ pointsReward: 25 })
        .expect(200)
        .expect((r) => expect(r.body.pointsReward).toBe(25));

      await http
        .delete(`/api/waste-categories/${created.body.id}`)
        .set(auth(admin))
        .expect(204);
      const list = await http.get('/api/waste-categories').expect(200);
      expect(list.body).toHaveLength(3); // la desactivada ya no sale
    });

    it('valida el body (400)', async () => {
      await http
        .post('/api/waste-categories')
        .set(auth(admin))
        .send({ slug: 'Con Espacios' })
        .expect(400);
    });
  });

  // ---------------------------------------------------------------------------
  describe('GET /collection-points', () => {
    it('pagina los 20 puntos del seed', async () => {
      const res = await http
        .get('/api/collection-points')
        .query({ page: 2, limit: 5 })
        .expect(200);
      expect(res.body.meta).toEqual({
        total: 20,
        page: 2,
        limit: 5,
        totalPages: 4,
      });
      expect(res.body.data).toHaveLength(5);
      expect(res.body.data[0].categories.length).toBeGreaterThan(0);
    });

    it('filtra por categoría sin recortar las categorías del punto', async () => {
      const res = await http
        .get('/api/collection-points')
        .query({ category: 'aceite', limit: 50 })
        .expect(200);
      expect(res.body.meta.total).toBeGreaterThan(0);
      for (const p of res.body.data) {
        expect(p.categories.map((c: { slug: string }) => c.slug)).toContain(
          'aceite',
        );
      }
      const sf = res.body.data.find(
        (p: { id: string }) => p.id === sanFernandoId,
      );
      expect(sf.categories).toHaveLength(2); // aceite + pilas
    });

    it('busca por barrio y filtra verificados', async () => {
      const res = await http
        .get('/api/collection-points')
        .query({ search: 'limonar' })
        .expect(200);
      expect(res.body.data[0].neighborhood).toBe('Limonar');

      const verified = await http
        .get('/api/collection-points')
        .query({ verified: 'false', limit: 50 })
        .expect(200);
      expect(verified.body.meta.total).toBeGreaterThan(0);
      expect(
        verified.body.data.every((p: { isVerified: boolean }) => !p.isVerified),
      ).toBe(true);
    });

    it('detalle por id; 404 si no existe; 400 si no es uuid', async () => {
      await http.get(`/api/collection-points/${sanFernandoId}`).expect(200);
      await http
        .get('/api/collection-points/00000000-0000-4000-8000-000000000000')
        .expect(404);
      await http.get('/api/collection-points/no-es-uuid').expect(400);
    });
  });

  // ---------------------------------------------------------------------------
  describe('GET /collection-points/nearby (recomendador)', () => {
    // Casa de Camila en Limonar
    const lat = 3.3921;
    const lng = -76.5458;

    it('verificados primero y luego por distancia, todos dentro del radio', async () => {
      const res = await http
        .get('/api/collection-points/nearby')
        .query({ lat, lng, radiusKm: 6, limit: 50 })
        .expect(200);
      const pts: { isVerified: boolean; distanceKm: number }[] = res.body;
      expect(pts.length).toBeGreaterThan(3);
      expect(pts.every((p) => p.distanceKm <= 6)).toBe(true);
      expect(pts.every((p) => typeof p.distanceKm === 'number')).toBe(true);

      const firstUnverified = pts.findIndex((p) => !p.isVerified);
      if (firstUnverified >= 0) {
        expect(pts.slice(firstUnverified).every((p) => !p.isVerified)).toBe(
          true,
        );
      }
      const verified = pts.filter((p) => p.isVerified).map((p) => p.distanceKm);
      expect(verified).toEqual([...verified].sort((a, b) => a - b));
    });

    it('el más cercano para aceite es el de Limonar', async () => {
      const res = await http
        .get('/api/collection-points/nearby')
        .query({ lat, lng, category: 'aceite', limit: 3 })
        .expect(200);
      expect(res.body[0].name).toBe('Aceite Limpio Limonar');
      expect(res.body[0].distanceKm).toBeLessThan(0.5);
      expect(typeof res.body[0].isOpenNow).toBe('boolean');
      expect(res.body.length).toBeLessThanOrEqual(3);
    });

    it('lista vacía si no hay nada en el radio', async () => {
      const res = await http
        .get('/api/collection-points/nearby')
        .query({ lat: 4.711, lng: -74.072, radiusKm: 5 }) // Bogotá
        .expect(200);
      expect(res.body).toEqual([]);
    });

    it('400 con coordenadas inválidas', async () => {
      await http
        .get('/api/collection-points/nearby')
        .query({ lat: 200, lng: -76.5 })
        .expect(400);
    });
  });

  // ---------------------------------------------------------------------------
  describe('administración de puntos', () => {
    let newId: string;

    it('citizen no puede crear (403); admin crea', async () => {
      const body = {
        name: 'Punto de prueba e2e',
        address: 'Cl. 1 # 1-1',
        neighborhood: 'Prueba',
        latitude: 3.4,
        longitude: -76.53,
        openingHours: [{ day: 1, opens: '08:00', closes: '17:00' }],
        categoryIds: [categories.pilas],
      };
      await http
        .post('/api/collection-points')
        .set(auth(camila))
        .send(body)
        .expect(403);
      const res = await http
        .post('/api/collection-points')
        .set(auth(admin))
        .send(body)
        .expect(201);
      newId = res.body.id;
      expect(res.body.isVerified).toBe(false);
    });

    it('400 si una categoría no existe', async () => {
      await http
        .post('/api/collection-points')
        .set(auth(admin))
        .send({
          name: 'Malo',
          address: 'x',
          neighborhood: 'x',
          latitude: 3.4,
          longitude: -76.5,
          openingHours: [],
          categoryIds: ['00000000-0000-4000-8000-000000000000'],
        })
        .expect(400);
    });

    it('el operador edita su punto pero no uno ajeno', async () => {
      await http
        .patch(`/api/collection-points/${sanFernandoId}`)
        .set(auth(operator))
        .send({ phone: '+57 602 555 9999' })
        .expect(200)
        .expect((r) => expect(r.body.phone).toBe('+57 602 555 9999'));
      await http
        .patch(`/api/collection-points/${unicentroId}`)
        .set(auth(operator))
        .send({ phone: '1' })
        .expect(403);
    });

    it('admin cambia categorías y da el sello', async () => {
      await http
        .patch(`/api/collection-points/${newId}`)
        .set(auth(admin))
        .send({ categoryIds: [categories.pilas, categories.aceite] })
        .expect(200)
        .expect((r) => expect(r.body.categories).toHaveLength(2));
      await http
        .patch(`/api/collection-points/${newId}/verification`)
        .set(auth(operator))
        .send({ isVerified: true })
        .expect(403);
      await http
        .patch(`/api/collection-points/${newId}/verification`)
        .set(auth(admin))
        .send({ isVerified: true })
        .expect(200)
        .expect((r) => expect(r.body.isVerified).toBe(true));
    });

    it('admin desactiva: deja de aparecer', async () => {
      await http
        .delete(`/api/collection-points/${newId}`)
        .set(auth(admin))
        .expect(204);
      await http.get(`/api/collection-points/${newId}`).expect(404);
    });
  });

  // ---------------------------------------------------------------------------
  describe('POST /collection-points/:id/drop-offs', () => {
    const dropOff = (token: string, pointId: string, body: object) =>
      http
        .post(`/api/collection-points/${pointId}/drop-offs`)
        .set(auth(token))
        .send(body);

    it('citizen no puede registrar (403)', async () => {
      await dropOff(camila, sanFernandoId, {
        userEmail: 'camila@ecopunto.co',
        categoryId: categories.pilas,
        quantity: 3,
      }).expect(403);
    });

    it('el operador registra y Camila gana EcoPuntos + notificación', async () => {
      const before = await http
        .get('/api/auth/me')
        .set(auth(camila))
        .expect(200);
      const res = await dropOff(operator, sanFernandoId, {
        userEmail: 'CAMILA@ecopunto.co',
        categoryId: categories.pilas,
        quantity: 3,
      }).expect(201);
      expect(res.body.pointsAwarded).toBe(50);
      expect(res.body.quantity).toBe(3);

      const after = await http
        .get('/api/auth/me')
        .set(auth(camila))
        .expect(200);
      const pts = (u: {
        body: { ecoPoints?: number; user?: { ecoPoints: number } };
      }) => u.body.ecoPoints ?? u.body.user!.ecoPoints;
      expect(pts(after)).toBe(pts(before) + 50);

      const notifs = await http
        .get('/api/notifications')
        .set(auth(camila))
        .expect(200);
      expect(notifs.body.data[0].title).toBe('Registramos tu entrega');
    });

    it('400 si el punto no recibe la categoría', async () => {
      await dropOff(operator, sanFernandoId, {
        userEmail: 'camila@ecopunto.co',
        categoryId: categories.electronicos,
        quantity: 1,
      }).expect(400);
    });

    it('403 en un punto que no opera; 404 con correo desconocido', async () => {
      await dropOff(operator, unicentroId, {
        userEmail: 'camila@ecopunto.co',
        categoryId: categories.pilas,
        quantity: 1,
      }).expect(403);
      await dropOff(operator, sanFernandoId, {
        userEmail: 'nadie@ecopunto.co',
        categoryId: categories.pilas,
        quantity: 1,
      }).expect(404);
    });

    it('400 si la cantidad no es positiva', async () => {
      await dropOff(operator, sanFernandoId, {
        userEmail: 'camila@ecopunto.co',
        categoryId: categories.pilas,
        quantity: 0,
      }).expect(400);
    });
  });
});
