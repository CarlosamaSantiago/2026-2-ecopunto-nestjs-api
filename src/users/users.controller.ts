import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Auth } from '../auth/decorators/auth.decorator.js';
import { GetUser } from '../auth/decorators/get-user.decorator.js';
import {
  UpdateProfileDto,
  UpdateUserRolesDto,
  UpdateUserStatusDto,
  UsersQueryDto,
} from './dto/users.dto.js';
import { User } from './entities/user.entity.js';
import { ValidRoles } from './enums/valid-roles.enum.js';
import { UsersService } from './users.service.js';

/** 👤 Dueño: Santiago */
@ApiTags('Users')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @Auth(ValidRoles.admin)
  @ApiOperation({
    summary: '[admin] Listar usuarios (paginado, filtro por rol)',
  })
  findAll(@Query() query: UsersQueryDto) {
    return this.usersService.findAll(query);
  }

  @Patch('me')
  @Auth()
  @ApiOperation({ summary: 'Editar mi perfil' })
  updateProfile(@GetUser() user: User, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(user, dto);
  }

  @Get(':id')
  @Auth(ValidRoles.admin)
  @ApiOperation({ summary: '[admin] Ver un usuario' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.usersService.findOneOrFail(id);
  }

  @Patch(':id/roles')
  @Auth(ValidRoles.admin)
  @ApiOperation({ summary: '[admin] Asignar roles' })
  updateRoles(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserRolesDto,
    @GetUser() actor: User,
  ) {
    return this.usersService.updateRoles(id, dto, actor);
  }

  @Patch(':id/status')
  @Auth(ValidRoles.admin)
  @ApiOperation({ summary: '[admin] Activar / desactivar usuario' })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserStatusDto,
    @GetUser() actor: User,
  ) {
    return this.usersService.updateStatus(id, dto, actor);
  }
}
