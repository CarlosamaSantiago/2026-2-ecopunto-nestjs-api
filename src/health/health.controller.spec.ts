import { ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { SeedController } from '../seed/seed.controller.js';
import { SeedService } from '../seed/seed.service.js';
import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  it('reporta la BD arriba o abajo', async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce([1])
      .mockRejectedValueOnce(new Error('down'));
    const controller = new HealthController({ query } as unknown as DataSource);
    expect((await controller.check()).database).toBe('up');
    expect((await controller.check()).database).toBe('down');
  });
});

describe('SeedController', () => {
  const seedService = { run: vi.fn(() => 'ok') } as unknown as SeedService;
  const config = (enabled: string) =>
    ({ get: () => enabled }) as unknown as ConfigService;

  it('solo corre si SEED_ENABLED=true', () => {
    expect(new SeedController(seedService, config('true')).run()).toBe('ok');
    expect(() =>
      new SeedController(seedService, config('false')).run(),
    ).toThrow(ForbiddenException);
  });
});
