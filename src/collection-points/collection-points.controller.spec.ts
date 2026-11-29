import { User } from '../users/entities/user.entity.js';
import { CollectionPointsController } from './collection-points.controller.js';
import { CollectionPointsService } from './collection-points.service.js';

describe('CollectionPointsController', () => {
  const service = {
    findAll: vi.fn().mockResolvedValue('findAll'),
    findNearby: vi.fn().mockResolvedValue('nearby'),
    findOne: vi.fn().mockResolvedValue('findOne'),
    create: vi.fn().mockResolvedValue('create'),
    update: vi.fn().mockResolvedValue('update'),
    setVerified: vi.fn().mockResolvedValue('verified'),
    remove: vi.fn().mockResolvedValue(undefined),
    registerDropOff: vi.fn().mockResolvedValue('dropOff'),
  };
  const controller = new CollectionPointsController(
    service as unknown as CollectionPointsService,
  );
  const actor = { id: 'o1' } as User;

  it('delega cada endpoint al service', async () => {
    const query = { page: 1, limit: 10 } as never;
    await expect(controller.findAll(query)).resolves.toBe('findAll');
    const nearby = { lat: 3.4, lng: -76.5 } as never;
    await expect(controller.findNearby(nearby)).resolves.toBe('nearby');
    await expect(controller.findOne('p1')).resolves.toBe('findOne');
    await expect(controller.create({} as never)).resolves.toBe('create');
    await expect(controller.update('p1', { name: 'X' }, actor)).resolves.toBe(
      'update',
    );
    expect(service.update).toHaveBeenCalledWith('p1', { name: 'X' }, actor);
    await expect(
      controller.setVerified('p1', { isVerified: true }),
    ).resolves.toBe('verified');
    await controller.remove('p1');
    expect(service.remove).toHaveBeenCalledWith('p1');
    const dto = { userEmail: 'a@b.co', categoryId: 'c1', quantity: 1 };
    await expect(controller.registerDropOff('p1', dto, actor)).resolves.toBe(
      'dropOff',
    );
    expect(service.registerDropOff).toHaveBeenCalledWith('p1', dto, actor);
  });
});
