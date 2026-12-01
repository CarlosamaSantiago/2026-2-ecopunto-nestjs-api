import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import { User } from '../users/entities/user.entity.js';
import { ValidRoles } from '../users/enums/valid-roles.enum.js';
import { AuthService } from './auth.service.js';

const baseUser = (overrides: Partial<User> = {}): User =>
  ({
    id: 'u1',
    email: 'camila@ecopunto.co',
    fullName: 'Camila Rodríguez',
    roles: [ValidRoles.citizen],
    isActive: true,
    tokenVersion: 0,
    ...overrides,
  }) as User;

describe('AuthService', () => {
  let service: AuthService;
  const repo = {
    create: vi.fn((data: Partial<User>) => ({
      id: 'u1',
      roles: [ValidRoles.citizen],
      ...data,
    })),
    save: vi.fn(),
    findOne: vi.fn(),
    increment: vi.fn(),
  };
  const jwt = { sign: vi.fn(() => 'signed.jwt.token') };

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getRepositoryToken(User), useValue: repo },
        { provide: JwtService, useValue: jwt },
      ],
    }).compile();
    service = moduleRef.get(AuthService);
  });

  describe('register', () => {
    it('hashea la contraseña y devuelve token', async () => {
      const res = await service.register({
        fullName: 'Camila',
        email: 'camila@ecopunto.co',
        password: 'Abc12345',
      });
      const saved = repo.create.mock.calls[0][0];
      expect(saved.password).not.toBe('Abc12345');
      expect(bcrypt.compareSync('Abc12345', saved.password!)).toBe(true);
      expect(res.token).toBe('signed.jwt.token');
    });

    it('correo repetido -> 400 en español', async () => {
      repo.save.mockRejectedValueOnce({ code: '23505' });
      await expect(
        service.register({
          fullName: 'C',
          email: 'a@a.co',
          password: 'Abc12345',
        }),
      ).rejects.toThrow('Ya existe una cuenta con ese correo');
    });

    it('otros errores de BD se propagan', async () => {
      repo.save.mockRejectedValueOnce(new Error('db caída'));
      await expect(
        service.register({
          fullName: 'C',
          email: 'a@a.co',
          password: 'Abc12345',
        }),
      ).rejects.toThrow('db caída');
    });
  });

  describe('login', () => {
    const withPassword = (o: Partial<User> = {}) =>
      baseUser({ password: bcrypt.hashSync('Abc12345', 4), ...o });

    it('credenciales correctas -> sesión', async () => {
      repo.findOne.mockResolvedValue(withPassword());
      const res = await service.login({
        email: 'CAMILA@ecopunto.co ',
        password: 'Abc12345',
      });
      expect(repo.findOne.mock.calls[0][0].where.email).toBe(
        'camila@ecopunto.co',
      );
      expect(res.user?.email).toBe('camila@ecopunto.co');
      expect(res.token).toBeDefined();
    });

    it('contraseña incorrecta o usuario inexistente -> 401', async () => {
      repo.findOne.mockResolvedValueOnce(withPassword());
      await expect(
        service.login({ email: 'a@a.co', password: 'mala' }),
      ).rejects.toThrow(UnauthorizedException);
      repo.findOne.mockResolvedValueOnce(null);
      await expect(
        service.login({ email: 'a@a.co', password: 'x' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('usuario inactivo -> 401', async () => {
      repo.findOne.mockResolvedValue(withPassword({ isActive: false }));
      await expect(
        service.login({ email: 'a@a.co', password: 'Abc12345' }),
      ).rejects.toThrow('Usuario inactivo');
    });

    it('el JWT lleva id, roles y tokenVersion (tv)', async () => {
      repo.findOne.mockResolvedValue(withPassword({ tokenVersion: 3 }));
      await service.login({ email: 'a@a.co', password: 'Abc12345' });
      expect(jwt.sign).toHaveBeenCalledWith({
        id: 'u1',
        email: 'camila@ecopunto.co',
        fullName: 'Camila Rodríguez',
        roles: [ValidRoles.citizen],
        tv: 3,
      });
    });
  });

  it('logout sube tokenVersion', async () => {
    const res = await service.logout(baseUser());
    expect(repo.increment).toHaveBeenCalledWith(
      { id: 'u1' },
      'tokenVersion',
      1,
    );
    expect(res.message).toBe('Sesión cerrada');
  });
});
