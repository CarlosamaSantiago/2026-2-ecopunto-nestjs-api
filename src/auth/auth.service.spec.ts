import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import { generate } from 'otplib';
import { User } from '../users/entities/user.entity.js';
import { ValidRoles } from '../users/enums/valid-roles.enum.js';
import { AuthService } from './auth.service.js';

const SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';

const baseUser = (overrides: Partial<User> = {}): User =>
  ({
    id: 'u1',
    email: 'camila@ecopunto.co',
    fullName: 'Camila Rodríguez',
    roles: [ValidRoles.citizen],
    isActive: true,
    twoFactorEnabled: false,
    twoFactorSecret: null,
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
    update: vi.fn(),
    increment: vi.fn(),
  };
  const jwt = { sign: vi.fn(() => 'signed.jwt.token'), verify: vi.fn() };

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

    it('con 2FA activo devuelve tempToken de 5 min con purpose 2fa', async () => {
      repo.findOne.mockResolvedValue(withPassword({ twoFactorEnabled: true }));
      const res = await service.login({
        email: 'a@a.co',
        password: 'Abc12345',
      });
      expect(res).toEqual({
        requiresTwoFactor: true,
        tempToken: 'signed.jwt.token',
      });
      const [payload, options] = jwt.sign.mock.calls[0] as unknown as [
        { purpose: string },
        { expiresIn: string },
      ];
      expect(payload.purpose).toBe('2fa');
      expect(options.expiresIn).toBe('5m');
    });
  });

  describe('verifyTwoFactor', () => {
    const user2fa = () =>
      baseUser({ twoFactorEnabled: true, twoFactorSecret: SECRET });

    it('código correcto -> sesión completa', async () => {
      jwt.verify.mockReturnValue({ id: 'u1', purpose: '2fa', tv: 0 });
      repo.findOne.mockResolvedValue(user2fa());
      const res = await service.verifyTwoFactor({
        tempToken: 'temp',
        code: await generate({ secret: SECRET }),
      });
      expect(res.token).toBe('signed.jwt.token');
    });

    it('código incorrecto -> 401', async () => {
      jwt.verify.mockReturnValue({ id: 'u1', purpose: '2fa', tv: 0 });
      repo.findOne.mockResolvedValue(user2fa());
      await expect(
        service.verifyTwoFactor({ tempToken: 't', code: '000000' }),
      ).rejects.toThrow('Código de verificación incorrecto');
    });

    it('tempToken vencido o inválido -> 401', async () => {
      jwt.verify.mockImplementation(() => {
        throw new Error('jwt expired');
      });
      await expect(
        service.verifyTwoFactor({ tempToken: 't', code: '123456' }),
      ).rejects.toThrow('La verificación expiró');
    });

    it('un token de acceso normal no sirve como tempToken', async () => {
      jwt.verify.mockReturnValue({ id: 'u1', purpose: 'access', tv: 0 });
      await expect(
        service.verifyTwoFactor({ tempToken: 't', code: '123456' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('usuario sin 2FA, inactivo o con sesión cerrada -> 401', async () => {
      jwt.verify.mockReturnValue({ id: 'u1', purpose: '2fa', tv: 0 });
      repo.findOne.mockResolvedValueOnce(baseUser());
      await expect(
        service.verifyTwoFactor({ tempToken: 't', code: '1' }),
      ).rejects.toThrow('no tiene 2FA activo');
      repo.findOne.mockResolvedValueOnce(baseUser({ isActive: false }));
      await expect(
        service.verifyTwoFactor({ tempToken: 't', code: '1' }),
      ).rejects.toThrow('Usuario no válido');
      repo.findOne.mockResolvedValueOnce(
        baseUser({
          twoFactorEnabled: true,
          twoFactorSecret: SECRET,
          tokenVersion: 3,
        }),
      );
      await expect(
        service.verifyTwoFactor({ tempToken: 't', code: '1' }),
      ).rejects.toThrow('La verificación expiró');
    });
  });

  describe('setup / enable / disable 2FA', () => {
    it('setup guarda un secreto y devuelve QR + otpauth', async () => {
      const res = await service.setupTwoFactor(baseUser());
      expect(res.otpauthUrl).toMatch(
        /^otpauth:\/\/totp\/EcoPunto:camila%40ecopunto\.co\?secret=/,
      );
      expect(res.qrCodeDataUrl).toMatch(/^data:image\/png;base64,/);
      expect(repo.update).toHaveBeenCalledWith(
        { id: 'u1' },
        { twoFactorSecret: res.secret },
      );
    });

    it('setup con 2FA ya activo -> 400', async () => {
      await expect(
        service.setupTwoFactor(baseUser({ twoFactorEnabled: true })),
      ).rejects.toThrow(BadRequestException);
    });

    it('enable con código correcto activa el 2FA', async () => {
      repo.findOne.mockResolvedValue(baseUser({ twoFactorSecret: SECRET }));
      const res = await service.enableTwoFactor(
        baseUser(),
        await generate({ secret: SECRET }),
      );
      expect(res).toEqual({ enabled: true });
      expect(repo.update).toHaveBeenCalledWith(
        { id: 'u1' },
        { twoFactorEnabled: true },
      );
    });

    it('enable sin setup previo, ya activo o con código malo -> 400', async () => {
      repo.findOne.mockResolvedValueOnce(baseUser());
      await expect(
        service.enableTwoFactor(baseUser(), '123456'),
      ).rejects.toThrow('Primero genera el código QR');
      repo.findOne.mockResolvedValueOnce(baseUser({ twoFactorEnabled: true }));
      await expect(
        service.enableTwoFactor(baseUser(), '123456'),
      ).rejects.toThrow('ya está activo');
      repo.findOne.mockResolvedValueOnce(baseUser({ twoFactorSecret: SECRET }));
      await expect(
        service.enableTwoFactor(baseUser(), '000000'),
      ).rejects.toThrow('Código de verificación incorrecto');
    });

    it('disable exige código válido y borra el secreto', async () => {
      repo.findOne.mockResolvedValue(
        baseUser({ twoFactorEnabled: true, twoFactorSecret: SECRET }),
      );
      await expect(
        service.disableTwoFactor(baseUser(), '000000'),
      ).rejects.toThrow(BadRequestException);
      const res = await service.disableTwoFactor(
        baseUser(),
        await generate({ secret: SECRET }),
      );
      expect(res).toEqual({ enabled: false });
      expect(repo.update).toHaveBeenCalledWith(
        { id: 'u1' },
        { twoFactorEnabled: false, twoFactorSecret: null },
      );
    });

    it('disable sin 2FA activo -> 400', async () => {
      repo.findOne.mockResolvedValue(baseUser());
      await expect(
        service.disableTwoFactor(baseUser(), '123456'),
      ).rejects.toThrow('no está activo');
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
