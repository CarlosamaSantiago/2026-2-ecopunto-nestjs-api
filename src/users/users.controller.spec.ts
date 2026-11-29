import { Test } from '@nestjs/testing';
import { UsersQueryDto } from './dto/users.dto.js';
import { User } from './entities/user.entity.js';
import { ValidRoles } from './enums/valid-roles.enum.js';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';

describe('UsersController', () => {
  let controller: UsersController;
  const service = {
    findAll: vi.fn(() => 'all'),
    findOneOrFail: vi.fn(() => 'one'),
    updateProfile: vi.fn(() => 'profile'),
    updateRoles: vi.fn(() => 'roles'),
    updateStatus: vi.fn(() => 'status'),
  };
  const actor = { id: 'admin' } as User;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [{ provide: UsersService, useValue: service }],
    }).compile();
    controller = moduleRef.get(UsersController);
  });

  it('delega cada ruta al servicio', () => {
    expect(controller.findAll(new UsersQueryDto())).toBe('all');
    expect(controller.findOne('u1')).toBe('one');
    expect(controller.updateProfile(actor, { fullName: 'X' })).toBe('profile');
    expect(
      controller.updateRoles('u1', { roles: [ValidRoles.operator] }, actor),
    ).toBe('roles');
    expect(service.updateRoles).toHaveBeenCalledWith(
      'u1',
      { roles: ['operator'] },
      actor,
    );
    expect(controller.updateStatus('u1', { isActive: false }, actor)).toBe(
      'status',
    );
  });
});
