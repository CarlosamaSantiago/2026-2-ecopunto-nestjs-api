import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  paginate,
  Paginated,
} from '../common/interfaces/paginated.interface.js';
import { User } from './entities/user.entity.js';
import { ValidRoles } from './enums/valid-roles.enum.js';
import {
  UpdateProfileDto,
  UpdateUserRolesDto,
  UpdateUserStatusDto,
  UsersQueryDto,
} from './dto/users.dto.js';

/** 👤 Dueño: Santiago */
@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  /**
   * [admin] Lista paginada, más recientes primero.
   * - role:   usuarios que TENGAN ese rol (roles es text[])
   * - search: coincide con nombre o correo, sin importar mayúsculas
   */
  async findAll(query: UsersQueryDto): Promise<Paginated<User>> {
    const { page, limit, role, search } = query;
    const qb = this.userRepository
      .createQueryBuilder('user')
      .orderBy('user.createdAt', 'DESC')
      .addOrderBy('user.email', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    if (role) qb.andWhere(':role = ANY(user.roles)', { role });
    if (search?.trim()) {
      qb.andWhere('(user.fullName ILIKE :search OR user.email ILIKE :search)', {
        search: `%${search.trim()}%`,
      });
    }

    const [data, total] = await qb.getManyAndCount();
    return paginate(data, total, page, limit);
  }

  /** 404 si no existe. Lo usan otros módulos: mantener la firma. */
  async findOneOrFail(id: string): Promise<User> {
    const user = await this.userRepository.findOneBy({ id });
    if (!user) throw new NotFoundException(`Usuario ${id} no existe`);
    return user;
  }

  /** El propio usuario edita su nombre y teléfono. */
  async updateProfile(user: User, dto: UpdateProfileDto): Promise<User> {
    // Tipo explícito: Partial<User> choca con los tipos recursivos de TypeORM
    // según el orden en que TS resuelve las entidades.
    const changes: Partial<Pick<User, 'fullName' | 'phone'>> = {};
    if (dto.fullName !== undefined) changes.fullName = dto.fullName.trim();
    if (dto.phone !== undefined) changes.phone = dto.phone.trim() || null;

    if (Object.keys(changes).length > 0) {
      await this.userRepository.update({ id: user.id }, changes);
    }
    return this.findOneOrFail(user.id);
  }

  /**
   * [admin] Asigna roles (el "mecanismo de administración" del taller).
   * - Un admin no puede quitarse su propio rol admin (quedaría sin acceso).
   * - Si se cambian los roles de OTRO usuario, se cierran sus sesiones para que
   *   el nuevo JWT traiga los roles nuevos (el front decide la UI con ellos).
   */
  async updateRoles(
    id: string,
    dto: UpdateUserRolesDto,
    actor: User,
  ): Promise<User> {
    const user = await this.findOneOrFail(id);
    const roles = [...new Set(dto.roles)];

    if (id === actor.id && !roles.includes(ValidRoles.admin)) {
      throw new BadRequestException(
        'No puedes quitarte tu propio rol de administrador',
      );
    }

    user.roles = roles;
    await this.userRepository.save(user);
    if (id !== actor.id) await this.invalidateSessions(id);

    return this.findOneOrFail(id);
  }

  /** [admin] Activar / desactivar (soft delete). Desactivar cierra sus sesiones. */
  async updateStatus(
    id: string,
    dto: UpdateUserStatusDto,
    actor: User,
  ): Promise<User> {
    if (id === actor.id && !dto.isActive) {
      throw new BadRequestException('No puedes desactivar tu propia cuenta');
    }

    const user = await this.findOneOrFail(id);
    user.isActive = dto.isActive;
    await this.userRepository.save(user);
    if (!dto.isActive) await this.invalidateSessions(id);

    return this.findOneOrFail(id);
  }

  /** Misma técnica del logout: subir tokenVersion invalida todos sus JWT. */
  private async invalidateSessions(id: string) {
    await this.userRepository.increment({ id }, 'tokenVersion', 1);
  }
}
