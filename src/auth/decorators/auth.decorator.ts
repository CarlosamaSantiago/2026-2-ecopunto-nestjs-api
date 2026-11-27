import { applyDecorators, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ValidRoles } from '../../users/enums/valid-roles.enum.js';
import { UserRoleGuard } from '../guards/user-role.guard.js';
import { RoleProtected } from './role-protected.decorator.js';

/**
 * Protege una ruta con JWT y, opcionalmente, con roles.
 *
 *   @Auth()                          -> cualquier usuario autenticado
 *   @Auth(ValidRoles.admin)          -> solo admin
 *   @Auth(ValidRoles.admin, ValidRoles.operator)
 */
export function Auth(...roles: ValidRoles[]) {
  return applyDecorators(
    RoleProtected(...roles),
    UseGuards(AuthGuard('jwt'), UserRoleGuard),
    ApiBearerAuth('JWT-auth'),
    ApiUnauthorizedResponse({
      description: 'Token ausente, inválido o expirado',
    }),
    ApiForbiddenResponse({
      description: roles.length
        ? `Requiere uno de estos roles: ${roles.join(', ')}`
        : 'Usuario sin permisos',
    }),
  );
}
