import {
  BadRequestException,
  Injectable,
  NotImplementedException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { User } from '../users/entities/user.entity.js';
import { AuthResponseDto } from './dto/auth-response.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { VerifyTwoFactorDto } from './dto/two-factor.dto.js';
import { JwtPayload } from './interfaces/jwt-payload.interface.js';

const PG_UNIQUE_VIOLATION = '23505';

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
  // 🚧 TODO(Santiago) — ver PLAN en la carpeta del equipo
  // ---------------------------------------------------------------------------

  /** Valida tempToken (purpose '2fa') + código TOTP y devuelve la sesión completa. */
  verifyTwoFactor(_dto: VerifyTwoFactorDto): Promise<AuthResponseDto> {
    throw new NotImplementedException('TODO(Santiago): verificar 2FA');
  }

  /** Genera secreto TOTP (otplib.generateSecret) y devuelve { otpauthUrl, qrCodeDataUrl }. */
  setupTwoFactor(
    _user: User,
  ): Promise<{ otpauthUrl: string; qrCodeDataUrl: string }> {
    throw new NotImplementedException('TODO(Santiago): setup 2FA');
  }

  /** Confirma el primer código y pone twoFactorEnabled = true. */
  enableTwoFactor(_user: User, _code: string): Promise<{ enabled: boolean }> {
    throw new NotImplementedException('TODO(Santiago): enable 2FA');
  }

  /** Pide un código válido y apaga el 2FA. */
  disableTwoFactor(_user: User, _code: string): Promise<{ enabled: boolean }> {
    throw new NotImplementedException('TODO(Santiago): disable 2FA');
  }

  /** Incrementa user.tokenVersion => todos los tokens anteriores quedan inválidos. */
  logout(_user: User): Promise<{ message: string }> {
    throw new NotImplementedException('TODO(Santiago): logout');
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
}
