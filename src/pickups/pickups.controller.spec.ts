import { User } from '../users/entities/user.entity.js';
import { PickupsController } from './pickups.controller.js';
import { PickupStatus, TimeSlot } from './enums/pickup.enums.js';
import { PickupsService } from './pickups.service.js';

/** El controller solo delega: verificamos que pase los datos correctos. */
describe('PickupsController', () => {
  const service = {
    create: vi.fn().mockResolvedValue('create'),
    findAll: vi.fn().mockResolvedValue('findAll'),
    findOne: vi.fn().mockResolvedValue('findOne'),
    reschedule: vi.fn().mockResolvedValue('reschedule'),
    cancel: vi.fn().mockResolvedValue('cancel'),
    updateStatus: vi.fn().mockResolvedValue('updateStatus'),
    assignOperator: vi.fn().mockResolvedValue('assignOperator'),
  };
  const controller = new PickupsController(
    service as unknown as PickupsService,
  );
  const user = { id: 'u1' } as User;

  it('delega cada endpoint al service', async () => {
    const dto = { addressId: 'a1' } as never;
    await expect(controller.create(dto, user)).resolves.toBe('create');
    expect(service.create).toHaveBeenCalledWith(dto, user);

    await expect(controller.findAll({} as never, user)).resolves.toBe(
      'findAll',
    );
    await expect(controller.findOne('p1', user)).resolves.toBe('findOne');
    expect(service.findOne).toHaveBeenCalledWith('p1', user);

    const re = { timeSlot: TimeSlot.MORNING_EARLY };
    await expect(controller.reschedule('p1', re, user)).resolves.toBe(
      'reschedule',
    );
    expect(service.reschedule).toHaveBeenCalledWith('p1', re, user);

    await expect(controller.cancel('p1', user)).resolves.toBe('cancel');

    const st = { status: PickupStatus.ON_THE_WAY };
    await expect(controller.updateStatus('p1', st, user)).resolves.toBe(
      'updateStatus',
    );
    expect(service.updateStatus).toHaveBeenCalledWith('p1', st, user);

    await expect(
      controller.assignOperator('p1', { operatorId: 'o1' }),
    ).resolves.toBe('assignOperator');
    expect(service.assignOperator).toHaveBeenCalledWith('p1', {
      operatorId: 'o1',
    });
  });
});
