import {
  createParamDecorator,
  ExecutionContext,
  InternalServerErrorException,
} from '@nestjs/common';
import { User } from '../../users/entities/user.entity.js';

/**
 * Inyecta el usuario autenticado en el handler.
 *
 *   findMine(@GetUser() user: User)
 *   findMine(@GetUser('id') userId: string)
 *
 * Solo funciona en rutas con @Auth().
 */
export const GetUser = createParamDecorator(
  (field: keyof User | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<{ user?: User }>();
    const user = request.user;
    if (!user) {
      throw new InternalServerErrorException(
        'No hay usuario en la request. ¿Olvidaste poner @Auth() en la ruta?',
      );
    }
    return field ? user[field] : user;
  },
);
