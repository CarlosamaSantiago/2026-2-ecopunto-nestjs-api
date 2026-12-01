import { ApiProperty } from '@nestjs/swagger';
import { ValidRoles } from '../../users/enums/valid-roles.enum.js';

export class AuthUserDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() email: string;
  @ApiProperty() fullName: string;
  @ApiProperty({ enum: ValidRoles, isArray: true }) roles: ValidRoles[];
}

/** Respuesta de login/register: el usuario y su JWT. */
export class AuthResponseDto {
  @ApiProperty({ type: AuthUserDto }) user: AuthUserDto;
  @ApiProperty() token: string;
}
