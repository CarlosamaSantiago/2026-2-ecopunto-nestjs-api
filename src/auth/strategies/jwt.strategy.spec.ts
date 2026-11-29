import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { User } from '../../users/entities/user.entity.js';
import { ValidRoles } from '../../users/enums/valid-roles.enum.js';
import { JwtPayload } from '../interfaces/jwt-payload.interface.js';
import { JwtStrategy } from './jwt.strategy.js';

describe('JwtStrategy.validate', () => {
  const repo = { findOne: vi.fn() };
  const config = {
    getOrThrow: () => 'secreto-de-prueba-123',
  } as unknown as ConfigService;
  const strategy = new JwtStrategy(repo as unknown as Repository<User>, config);

  const payload = (o: Partial<JwtPayload> = {}): JwtPayload => ({
    id: 'u1',
    email: 'a@a.co',
    fullName: 'A',
    roles: [ValidRoles.citizen],
    tv: 0,
    purpose: 'access',
    ...o,
  });
  const dbUser = (o: Partial<User> = {}) => ({
    id: 'u1',
    isActive: true,
    tokenVersion: 0,
    ...o,
  });

  beforeEach(() => vi.clearAllMocks());

  it('devuelve el usuario sin tokenVersion', async () => {
    repo.findOne.mockResolvedValue(dbUser());
    const user = await strategy.validate(payload());
    expect(user.id).toBe('u1');
    expect(user.tokenVersion).toBeUndefined();
  });

  it('rechaza tokens temporales de 2FA', async () => {
    await expect(
      strategy.validate(payload({ purpose: '2fa' })),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rechaza usuario inexistente, inactivo o con sesión cerrada (logout)', async () => {
    repo.findOne.mockResolvedValueOnce(null);
    await expect(strategy.validate(payload())).rejects.toThrow(
      'Token no válido',
    );
    repo.findOne.mockResolvedValueOnce(dbUser({ isActive: false }));
    await expect(strategy.validate(payload())).rejects.toThrow(
      'Usuario inactivo',
    );
    repo.findOne.mockResolvedValueOnce(dbUser({ tokenVersion: 1 }));
    await expect(strategy.validate(payload())).rejects.toThrow(
      'Sesión cerrada',
    );
  });
});
