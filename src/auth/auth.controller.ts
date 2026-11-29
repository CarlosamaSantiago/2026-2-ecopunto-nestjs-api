import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { User } from '../users/entities/user.entity.js';
import { AuthService } from './auth.service.js';
import { Auth } from './decorators/auth.decorator.js';
import { GetUser } from './decorators/get-user.decorator.js';
import {
  AuthResponseDto,
  TwoFactorSetupResponse,
} from './dto/auth-response.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { TwoFactorCodeDto, VerifyTwoFactorDto } from './dto/two-factor.dto.js';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Crear cuenta (rol citizen por defecto)' })
  @ApiOkResponse({ type: AuthResponseDto })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Iniciar sesión',
    description:
      'Si el usuario tiene 2FA activo responde { requiresTwoFactor, tempToken } y hay que llamar a /auth/2fa/verify',
  })
  @ApiOkResponse({ type: AuthResponseDto })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('2fa/verify')
  @HttpCode(200)
  @ApiOperation({ summary: 'Segundo paso del login con código TOTP' })
  @ApiOkResponse({ type: AuthResponseDto })
  verifyTwoFactor(@Body() dto: VerifyTwoFactorDto) {
    return this.authService.verifyTwoFactor(dto);
  }

  @Get('me')
  @Auth()
  @ApiOperation({ summary: 'Usuario autenticado (útil para validar el token)' })
  me(@GetUser() user: User) {
    return user;
  }

  @Post('logout')
  @HttpCode(200)
  @Auth()
  @ApiOperation({
    summary: 'Cerrar sesión (invalida todos los tokens del usuario)',
  })
  logout(@GetUser() user: User) {
    return this.authService.logout(user);
  }

  @Post('2fa/setup')
  @Auth()
  @ApiOperation({ summary: 'Genera secreto + QR para Google Authenticator' })
  @ApiOkResponse({ type: TwoFactorSetupResponse })
  setupTwoFactor(@GetUser() user: User) {
    return this.authService.setupTwoFactor(user);
  }

  @Post('2fa/enable')
  @HttpCode(200)
  @Auth()
  @ApiOperation({ summary: 'Activa 2FA confirmando el primer código' })
  enableTwoFactor(@GetUser() user: User, @Body() dto: TwoFactorCodeDto) {
    return this.authService.enableTwoFactor(user, dto.code);
  }

  @Post('2fa/disable')
  @HttpCode(200)
  @Auth()
  @ApiOperation({ summary: 'Desactiva 2FA (requiere código válido)' })
  disableTwoFactor(@GetUser() user: User, @Body() dto: TwoFactorCodeDto) {
    return this.authService.disableTwoFactor(user, dto.code);
  }
}
