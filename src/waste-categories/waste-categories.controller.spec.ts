import { WasteCategoriesController } from './waste-categories.controller.js';
import { WasteCategoriesService } from './waste-categories.service.js';

describe('WasteCategoriesController', () => {
  const service = {
    findAll: vi.fn().mockResolvedValue('findAll'),
    findOne: vi.fn().mockResolvedValue('findOne'),
    create: vi.fn().mockResolvedValue('create'),
    update: vi.fn().mockResolvedValue('update'),
    remove: vi.fn().mockResolvedValue(undefined),
  };
  const controller = new WasteCategoriesController(
    service as unknown as WasteCategoriesService,
  );

  it('delega cada endpoint al service', async () => {
    await expect(controller.findAll()).resolves.toBe('findAll');
    await expect(controller.findOne('pilas')).resolves.toBe('findOne');
    expect(service.findOne).toHaveBeenCalledWith('pilas');
    const dto = { slug: 'vidrio' } as never;
    await expect(controller.create(dto)).resolves.toBe('create');
    await expect(controller.update('c1', { name: 'X' })).resolves.toBe(
      'update',
    );
    expect(service.update).toHaveBeenCalledWith('c1', { name: 'X' });
    await controller.remove('c1');
    expect(service.remove).toHaveBeenCalledWith('c1');
  });
});
