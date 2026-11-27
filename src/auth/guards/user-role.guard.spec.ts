import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ValidRoles } from '../../users/enums/valid-roles.enum.js';
import { UserRoleGuard } from './user-role.guard.js';

/** Ejemplo de prueba unitaria sin BD: así se mockea un ExecutionContext. */
const contextWithUser = (roles: ValidRoles[]) =>
  ({
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ user: { fullName: 'Test', roles } }),
    }),
  }) as unknown as ExecutionContext;

describe('UserRoleGuard', () => {
  const reflector = new Reflector();
  const guard = new UserRoleGuard(reflector);

  afterEach(() => vi.restoreAllMocks());

  it('deja pasar si la ruta no exige roles', () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    expect(guard.canActivate(contextWithUser([ValidRoles.citizen]))).toBe(true);
  });

  it('deja pasar si el usuario tiene el rol', () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue([
      ValidRoles.admin,
    ]);
    expect(guard.canActivate(contextWithUser([ValidRoles.admin]))).toBe(true);
  });

  it('lanza 403 si el usuario no tiene el rol', () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue([
      ValidRoles.admin,
    ]);
    expect(() =>
      guard.canActivate(contextWithUser([ValidRoles.citizen])),
    ).toThrow(ForbiddenException);
  });
});
