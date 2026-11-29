import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ValidRoles } from '../../users/enums/valid-roles.enum.js';

export class AuthUserDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() email: string;
  @ApiProperty() fullName: string;
  @ApiProperty({ enum: ValidRoles, isArray: true }) roles: ValidRoles[];
}

/**
 * Respuesta de login/register.
 * - Sin 2FA: { user, token }
 * - Con 2FA: { requiresTwoFactor: true, tempToken } -> luego POST /auth/2fa/verify
 */
export class AuthResponseDto {
  @ApiPropertyOptional({ type: AuthUserDto }) user?: AuthUserDto;
  @ApiPropertyOptional() token?: string;
  @ApiPropertyOptional() requiresTwoFactor?: boolean;
  @ApiPropertyOptional() tempToken?: string;
}

export class TwoFactorSetupResponse {
  @ApiProperty({
    example: 'otpauth://totp/EcoPunto:camila%40ecopunto.co?secret=...',
  })
  otpauthUrl: string;

  @ApiProperty({ description: 'Imagen PNG en base64 para <img src=...>' })
  qrCodeDataUrl: string;

  @ApiProperty({
    example: 'JBSWY3DPEHPK3PXP',
    description: 'Para escribirlo a mano si no se puede escanear el QR',
  })
  secret: string;
}
