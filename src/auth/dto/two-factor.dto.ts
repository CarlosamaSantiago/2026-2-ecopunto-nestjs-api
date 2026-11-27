import { ApiProperty } from '@nestjs/swagger';
import { IsJWT, IsNumberString, Length } from 'class-validator';

/** Código de 6 dígitos de Google Authenticator / Authy. */
export class TwoFactorCodeDto {
  @ApiProperty({ example: '123456' })
  @IsNumberString()
  @Length(6, 6)
  code: string;
}

/** Segundo paso del login cuando el usuario tiene 2FA activo. */
export class VerifyTwoFactorDto extends TwoFactorCodeDto {
  @ApiProperty({ description: 'tempToken devuelto por POST /auth/login' })
  @IsJWT()
  tempToken: string;
}
