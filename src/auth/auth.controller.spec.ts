import { Test } from '@nestjs/testing';
import { User } from '../users/entities/user.entity.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';

/** El controller solo delega: verificamos que cada ruta llame al método correcto. */
describe('AuthController', () => {
  let controller: AuthController;
  const service = {
    register: vi.fn(() => 'register'),
    login: vi.fn(() => 'login'),
    verifyTwoFactor: vi.fn(() => 'verify'),
    logout: vi.fn(() => 'logout'),
    setupTwoFactor: vi.fn(() => 'setup'),
    enableTwoFactor: vi.fn(() => 'enable'),
    disableTwoFactor: vi.fn(() => 'disable'),
  };
  const user = { id: 'u1' } as User;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: service }],
    }).compile();
    controller = moduleRef.get(AuthController);
  });

  it('delega cada ruta al servicio', () => {
    const creds = { email: 'a@a.co', password: 'x' };
    expect(controller.register({ ...creds, fullName: 'A' })).toBe('register');
    expect(controller.login(creds)).toBe('login');
    expect(controller.verifyTwoFactor({ tempToken: 't', code: '123456' })).toBe(
      'verify',
    );
    expect(controller.me(user)).toBe(user);
    expect(controller.logout(user)).toBe('logout');
    expect(controller.setupTwoFactor(user)).toBe('setup');
    expect(controller.enableTwoFactor(user, { code: '123456' })).toBe('enable');
    expect(service.enableTwoFactor).toHaveBeenCalledWith(user, '123456');
    expect(controller.disableTwoFactor(user, { code: '654321' })).toBe(
      'disable',
    );
    expect(service.disableTwoFactor).toHaveBeenCalledWith(user, '654321');
  });
});
