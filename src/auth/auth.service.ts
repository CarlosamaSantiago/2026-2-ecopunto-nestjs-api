import {
  BadRequestException,
  Injectable,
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
        tokenVersion: true,
      },
    });

    if (!user || !bcrypt.compareSync(dto.password, user.password!)) {
      throw new UnauthorizedException('Correo o contraseña incorrectos');
    }
    if (!user.isActive) throw new UnauthorizedException('Usuario inactivo');

    return this.buildSession(user);
  }

  hashPassword(plain: string): string {
    return bcrypt.hashSync(plain, 10);
  }

  // ---------------------------------------------------------------------------
  // Logout
  // ---------------------------------------------------------------------------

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
      token: this.signToken(user),
    };
  }

  protected signToken(user: User): string {
    const payload: JwtPayload = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      roles: user.roles,
      tv: user.tokenVersion ?? 0,
    };
    return this.jwtService.sign(payload);
  }
}
