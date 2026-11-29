import { User } from '../users/entities/user.entity.js';
import { EcoPointsService } from './eco-points.service.js';
import { RewardsController } from './rewards.controller.js';
import { RewardsService } from './rewards.service.js';

describe('RewardsController', () => {
  const rewards = {
    findAll: vi.fn().mockResolvedValue('findAll'),
    getSummary: vi.fn().mockResolvedValue('summary'),
    findMyRedemptions: vi.fn().mockResolvedValue('redemptions'),
    redeem: vi.fn().mockResolvedValue('redeem'),
    create: vi.fn().mockResolvedValue('create'),
    update: vi.fn().mockResolvedValue('update'),
    remove: vi.fn().mockResolvedValue(undefined),
  };
  const ecoPoints = { findTransactions: vi.fn().mockResolvedValue('txs') };
  const controller = new RewardsController(
    rewards as unknown as RewardsService,
    ecoPoints as unknown as EcoPointsService,
  );
  const user = { id: 'u1' } as User;

  it('delega cada endpoint al service correspondiente', async () => {
    await expect(controller.findAll()).resolves.toBe('findAll');
    await expect(controller.getSummary(user)).resolves.toBe('summary');
    const pagination = { page: 1, limit: 10 } as never;
    await expect(controller.findTransactions(user, pagination)).resolves.toBe(
      'txs',
    );
    expect(ecoPoints.findTransactions).toHaveBeenCalledWith(user, pagination);
    await expect(controller.findMyRedemptions(user)).resolves.toBe(
      'redemptions',
    );
    await expect(controller.redeem('r1', user)).resolves.toBe('redeem');
    expect(rewards.redeem).toHaveBeenCalledWith('r1', user);
    await expect(controller.create({ title: 'Café', cost: 1 })).resolves.toBe(
      'create',
    );
    await expect(controller.update('r1', { cost: 2 })).resolves.toBe('update');
    expect(rewards.update).toHaveBeenCalledWith('r1', { cost: 2 });
    await controller.remove('r1');
    expect(rewards.remove).toHaveBeenCalledWith('r1');
  });
});
