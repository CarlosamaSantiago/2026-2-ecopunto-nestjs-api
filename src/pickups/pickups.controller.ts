import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Auth } from '../auth/decorators/auth.decorator.js';
import { GetUser } from '../auth/decorators/get-user.decorator.js';
import { User } from '../users/entities/user.entity.js';
import { ValidRoles } from '../users/enums/valid-roles.enum.js';
import {
  AssignOperatorDto,
  CreatePickupDto,
  PickupsQueryDto,
  ReschedulePickupDto,
  UpdatePickupStatusDto,
} from './dto/pickup.dto.js';
import { PickupsService } from './pickups.service.js';

/** 👤 Dueña: María José — "Agendar recolección" + "Seguimiento" */
@ApiTags('Pickups')
@Controller('pickups')
export class PickupsController {
  constructor(private readonly service: PickupsService) {}

  @Post()
  @Auth(ValidRoles.citizen)
  @ApiOperation({ summary: 'Agendar recolección a domicilio' })
  create(@Body() dto: CreatePickupDto, @GetUser() user: User) {
    return this.service.create(dto, user);
  }

  @Get()
  @Auth()
  @ApiOperation({
    summary: 'Mis recolecciones (operator: asignadas, admin: todas)',
  })
  findAll(@Query() query: PickupsQueryDto, @GetUser() user: User) {
    return this.service.findAll(query, user);
  }

  @Get(':id')
  @Auth()
  @ApiOperation({ summary: 'Detalle + línea de tiempo de estados' })
  findOne(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User) {
    return this.service.findOne(id, user);
  }

  @Patch(':id')
  @Auth(ValidRoles.citizen)
  @ApiOperation({ summary: 'Reagendar (solo si está SCHEDULED)' })
  reschedule(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReschedulePickupDto,
    @GetUser() user: User,
  ) {
    return this.service.reschedule(id, dto, user);
  }

  @Patch(':id/cancel')
  @Auth()
  @ApiOperation({ summary: 'Cancelar recolección' })
  cancel(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User) {
    return this.service.cancel(id, user);
  }

  @Patch(':id/status')
  @Auth(ValidRoles.operator, ValidRoles.admin)
  @ApiOperation({
    summary: '[operator|admin] Avanzar estado (máquina de estados)',
  })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePickupStatusDto,
    @GetUser() actor: User,
  ) {
    return this.service.updateStatus(id, dto, actor);
  }

  @Patch(':id/assign')
  @Auth(ValidRoles.admin)
  @ApiOperation({ summary: '[admin] Asignar reciclador/operador' })
  assignOperator(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignOperatorDto,
  ) {
    return this.service.assignOperator(id, dto);
  }
}
