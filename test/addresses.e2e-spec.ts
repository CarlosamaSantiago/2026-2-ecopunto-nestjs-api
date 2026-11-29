import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { setupApp } from '../src/setup-app.js';

/** "Mis direcciones": el seed le deja a Camila "Casa" (predeterminada) y "Universidad". */
describe('Addresses (e2e)', () => {
  let app: INestApplication<App>;
  let http: ReturnType<typeof request>;
  let camila: string;
  let stranger: string;

  type Addr = { id: string; label: string; isDefault: boolean };
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const mine = async (token: string) =>
    (await http.get('/api/addresses').set(auth(token)).expect(200))
      .body as Addr[];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = setupApp(moduleRef.createNestApplication());
    await app.init();
    http = request(app.getHttpServer());

    await http.post('/api/seed').expect(200);
    const res = await http
      .post('/api/auth/login')
      .send({ email: 'camila@ecopunto.co', password: 'Ecopunto123' })
      .expect(200);
    camila = res.body.token;
    const reg = await http
      .post('/api/auth/register')
      .send({
        fullName: 'Vecino Curioso',
        email: `vecino${Date.now()}@test.co`,
        password: 'Abc12345',
      })
      .expect(201);
    stranger = reg.body.token;
  });

  afterAll(async () => {
    await app.close();
  });

  it('401 sin token', async () => {
    await http.get('/api/addresses').expect(401);
  });

  it('Camila ve sus 2 direcciones, la predeterminada primero', async () => {
    const list = await mine(camila);
    expect(list.map((a) => a.label)).toEqual(['Casa', 'Universidad']);
    expect(list.filter((a) => a.isDefault)).toHaveLength(1);
  });

  it('la primera dirección de un usuario nuevo queda predeterminada', async () => {
    const res = await http
      .post('/api/addresses')
      .set(auth(stranger))
      .send({ label: 'Casa', line: 'Cra. 1 # 2-3' })
      .expect(201);
    expect(res.body.isDefault).toBe(true);
  });

  it('crear como predeterminada quita la anterior', async () => {
    await http
      .post('/api/addresses')
      .set(auth(camila))
      .send({ label: 'Abuela', line: 'Cl. 70 # 1-10', isDefault: true })
      .expect(201);
    const list = await mine(camila);
    expect(list.filter((a) => a.isDefault).map((a) => a.label)).toEqual([
      'Abuela',
    ]);
  });

  it('setDefault y update', async () => {
    const casa = (await mine(camila)).find((a) => a.label === 'Casa')!;
    await http
      .patch(`/api/addresses/${casa.id}/default`)
      .set(auth(camila))
      .expect(200)
      .expect((r) => expect(r.body.isDefault).toBe(true));
    expect((await mine(camila)).filter((a) => a.isDefault)).toHaveLength(1);

    await http
      .patch(`/api/addresses/${casa.id}`)
      .set(auth(camila))
      .send({ label: 'Mi casa' })
      .expect(200)
      .expect((r) => expect(r.body.label).toBe('Mi casa'));
  });

  it('otro usuario no puede ver, editar ni borrar (404)', async () => {
    const [addr] = await mine(camila);
    await http
      .patch(`/api/addresses/${addr.id}`)
      .set(auth(stranger))
      .send({ label: 'Hackeada' })
      .expect(404);
    await http
      .patch(`/api/addresses/${addr.id}/default`)
      .set(auth(stranger))
      .expect(404);
    await http
      .delete(`/api/addresses/${addr.id}`)
      .set(auth(stranger))
      .expect(404);
  });

  it('borrar la predeterminada pasa el default a otra', async () => {
    const def = (await mine(camila)).find((a) => a.isDefault)!;
    await http.delete(`/api/addresses/${def.id}`).set(auth(camila)).expect(204);
    const list = await mine(camila);
    expect(list.find((a) => a.id === def.id)).toBeUndefined();
    expect(list.filter((a) => a.isDefault)).toHaveLength(1);
  });

  it('valida el body (400)', async () => {
    await http
      .post('/api/addresses')
      .set(auth(camila))
      .send({ label: 'x', line: '1' })
      .expect(400);
  });
});
