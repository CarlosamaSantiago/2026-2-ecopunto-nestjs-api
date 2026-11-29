import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import { generateSecret, generateURI, verify } from 'otplib';
import QRCode from 'qrcode';
import { Repository } from 'typeorm';
import { User } from '../users/entities/user.entity.js';
import {
  AuthResponseDto,
  TwoFactorSetupResponse,
} from './dto/auth-response.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { VerifyTwoFactorDto } from './dto/two-factor.dto.js';
import { JwtPayload } from './interfaces/jwt-payload.interface.js';

const PG_UNIQUE_VIOLATION = '23505';
/** Nombre que aparece en Google Authenticator. */
const TOTP_ISSUER = 'EcoPunto';
const TOTP_TOLERANCE_SECONDS = 30;

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly jwtService: JwtService,
  ) {}

  // ---------------------------------------------------------------------------
  // ✅ Listo (base del proyecto)
  // ---------------------------------------------------------------------------

  async register(dto: RegisterDto): Promise<AuthResponseDto> {
    const { password, ...data } = dto;
    const user = this.userRepository.create({
      ...data,
      password: this.hashPassword(password),
    });

    try {
      await this.userRepository.save(user);
    } catch (error: unknown) {
      if ((error as { code?: string }).code === PG_UNIQUE_VIOLATION) {
        throw new BadRequestException('Ya existe una cuenta con ese correo');
      }
      throw error;
    }

    return this.buildSession(user);
  }

  async login(dto: LoginDto): Promise<AuthResponseDto> {
    const user = await this.userRepository.findOne({
      where: { email: dto.email.toLowerCase().trim() },
      select: {
        id: true,
        email: true,
        fullName: true,
        roles: true,
        password: true,
        isActive: true,
        twoFactorEnabled: true,
        tokenVersion: true,
      },
    });

    if (!user || !bcrypt.compareSync(dto.password, user.password!)) {
      throw new UnauthorizedException('Correo o contraseña incorrectos');
    }
    if (!user.isActive) throw new UnauthorizedException('Usuario inactivo');

    if (user.twoFactorEnabled) {
      // Token de 5 minutos que SOLO sirve para POST /auth/2fa/verify.
      return {
        requiresTwoFactor: true,
        tempToken: this.signToken(user, '2fa', '5m'),
      };
    }

    return this.buildSession(user);
  }

  hashPassword(plain: string): string {
    return bcrypt.hashSync(plain, 10);
  }

  // ---------------------------------------------------------------------------
  // 2FA (TOTP compatible con Google Authenticator / Authy) y logout
  // ---------------------------------------------------------------------------

  /**
   * Segundo paso del login: valida el tempToken (purpose '2fa', 5 min) y el
   * código de 6 dígitos. Si todo está bien devuelve la sesión completa.
   */
  async verifyTwoFactor(dto: VerifyTwoFactorDto): Promise<AuthResponseDto> {
    let payload: JwtPayload;
    try {
      payload = this.jwtService.verify<JwtPayload>(dto.tempToken);
    } catch {
      throw new UnauthorizedException(
        'La verificación expiró. Inicia sesión de nuevo',
      );
    }
    if (payload.purpose !== '2fa') {
      throw new UnauthorizedException('Token no válido para verificar 2FA');
    }

    const user = await this.findWithSecrets(payload.id);
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Usuario no válido');
    }
    if (!user.twoFactorEnabled || !user.twoFactorSecret) {
      throw new UnauthorizedException('Este usuario no tiene 2FA activo');
    }
    if (user.tokenVersion !== payload.tv) {
      throw new UnauthorizedException(
        'La verificación expiró. Inicia sesión de nuevo',
      );
    }
    if (!(await this.isValidCode(user.twoFactorSecret, dto.code))) {
      throw new UnauthorizedException('Código de verificación incorrecto');
    }

    return this.buildSession(user);
  }

  /**
   * Genera un secreto nuevo (todavía NO activa el 2FA) y devuelve el QR para
   * escanear. El 2FA queda activo cuando el usuario confirma un código en
   * enableTwoFactor(). Si ya estaba activo, hay que desactivarlo primero.
   */
  async setupTwoFactor(user: User): Promise<TwoFactorSetupResponse> {
    if (user.twoFactorEnabled) {
      throw new BadRequestException(
        'El 2FA ya está activo. Desactívalo primero para generar un código nuevo',
      );
    }

    const secret = generateSecret();
    await this.userRepository.update(
      { id: user.id },
      { twoFactorSecret: secret },
    );

    const otpauthUrl = generateURI({
      issuer: TOTP_ISSUER,
      label: user.email,
      secret,
    });
    const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl);

    return { otpauthUrl, qrCodeDataUrl, secret };
  }

  /** Confirma el primer código del autenticador y activa el 2FA. */
  async enableTwoFactor(
    user: User,
    code: string,
  ): Promise<{ enabled: boolean }> {
    const found = await this.findWithSecrets(user.id);
    if (found?.twoFactorEnabled) {
      throw new BadRequestException('El 2FA ya está activo');
    }
    if (!found?.twoFactorSecret) {
      throw new BadRequestException(
        'Primero genera el código QR (POST /auth/2fa/setup)',
      );
    }
    if (!(await this.isValidCode(found.twoFactorSecret, code))) {
      throw new BadRequestException('Código de verificación incorrecto');
    }

    await this.userRepository.update(
      { id: user.id },
      { twoFactorEnabled: true },
    );
    return { enabled: true };
  }

  /** Apaga el 2FA (exige un código válido para que nadie lo apague con un token robado). */
  async disableTwoFactor(
    user: User,
    code: string,
  ): Promise<{ enabled: boolean }> {
    const found = await this.findWithSecrets(user.id);
    if (!found?.twoFactorEnabled || !found.twoFactorSecret) {
      throw new BadRequestException('El 2FA no está activo');
    }
    if (!(await this.isValidCode(found.twoFactorSecret, code))) {
      throw new BadRequestException('Código de verificación incorrecto');
    }

    await this.userRepository.update(
      { id: user.id },
      { twoFactorEnabled: false, twoFactorSecret: null },
    );
    return { enabled: false };
  }

  /**
   * Logout real: sube user.tokenVersion. Todos los JWT firmados con la versión
   * anterior (en cualquier dispositivo) dejan de servir en JwtStrategy.
   */
  async logout(user: User): Promise<{ message: string }> {
    await this.userRepository.increment({ id: user.id }, 'tokenVersion', 1);
    return { message: 'Sesión cerrada' };
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  protected buildSession(user: User): AuthResponseDto {
    return {
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        roles: user.roles,
      },
      token: this.signToken(user, 'access'),
    };
  }

  protected signToken(
    user: User,
    purpose: JwtPayload['purpose'],
    expiresIn?: string,
  ): string {
    const payload: JwtPayload = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      roles: user.roles,
      tv: user.tokenVersion ?? 0,
      purpose,
    };
    return this.jwtService.sign(
      payload,
      expiresIn ? { expiresIn: expiresIn as never } : undefined,
    );
  }

  /** Usuario con las columnas select:false que necesita el 2FA. */
  private findWithSecrets(id: string) {
    return this.userRepository.findOne({
      where: { id },
      select: {
        id: true,
        email: true,
        fullName: true,
        roles: true,
        isActive: true,
        twoFactorEnabled: true,
        twoFactorSecret: true,
        tokenVersion: true,
      },
    });
  }

  /** Acepta el código actual y el de ±30 s (desfase del reloj del celular). */
  private async isValidCode(secret: string, code: string): Promise<boolean> {
    try {
      const result = await verify({
        secret,
        token: code,
        epochTolerance: TOTP_TOLERANCE_SECONDS,
      });
      return result.valid;
    } catch {
      return false;
    }
  }
}
