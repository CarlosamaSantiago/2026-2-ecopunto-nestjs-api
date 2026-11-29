import { User } from '../users/entities/user.entity.js';
import { AddressesController } from './addresses.controller.js';
import { AddressesService } from './addresses.service.js';

describe('AddressesController', () => {
  const service = {
    findMine: vi.fn().mockResolvedValue('mine'),
    create: vi.fn().mockResolvedValue('create'),
    update: vi.fn().mockResolvedValue('update'),
    setDefault: vi.fn().mockResolvedValue('default'),
    remove: vi.fn().mockResolvedValue(undefined),
  };
  const controller = new AddressesController(
    service as unknown as AddressesService,
  );
  const user = { id: 'u1' } as User;

  it('delega cada endpoint al service con el usuario autenticado', async () => {
    await expect(controller.findMine(user)).resolves.toBe('mine');
    const dto = { label: 'Casa', line: 'Cl. 1 # 2-3' };
    await expect(controller.create(dto, user)).resolves.toBe('create');
    expect(service.create).toHaveBeenCalledWith(dto, user);
    await expect(controller.update('a1', { label: 'X' }, user)).resolves.toBe(
      'update',
    );
    await expect(controller.setDefault('a1', user)).resolves.toBe('default');
    await controller.remove('a1', user);
    expect(service.remove).toHaveBeenCalledWith('a1', user);
  });
});
