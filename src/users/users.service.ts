import {
  Injectable,
  NotFoundException,
  NotImplementedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Paginated } from '../common/interfaces/paginated.interface.js';
import { User } from './entities/user.entity.js';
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

  /** Lista paginada con filtro por rol y búsqueda (admin). */
  findAll(_query: UsersQueryDto): Promise<Paginated<User>> {
    throw new NotImplementedException('TODO(Santiago)');
  }

  /** 404 si no existe. Lo usan otros módulos: mantener la firma. */
  async findOneOrFail(id: string): Promise<User> {
    const user = await this.userRepository.findOneBy({ id });
    if (!user) throw new NotFoundException(`Usuario ${id} no existe`);
    return user;
  }

  updateProfile(_user: User, _dto: UpdateProfileDto): Promise<User> {
    throw new NotImplementedException('TODO(Santiago)');
  }

  /** No permitir que un admin se quite a sí mismo el rol admin. */
  updateRoles(
    _id: string,
    _dto: UpdateUserRolesDto,
    _actor: User,
  ): Promise<User> {
    throw new NotImplementedException('TODO(Santiago)');
  }

  /** Activar / desactivar (soft delete). */
  updateStatus(
    _id: string,
    _dto: UpdateUserStatusDto,
    _actor: User,
  ): Promise<User> {
    throw new NotImplementedException('TODO(Santiago)');
  }
}
