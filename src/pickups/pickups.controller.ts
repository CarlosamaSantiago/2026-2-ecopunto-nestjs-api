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
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Auth } from '../auth/decorators/auth.decorator.js';
import { GetUser } from '../auth/decorators/get-user.decorator.js';
import { PaginatedResponseDto } from '../common/dto/paginated-response.dto.js';
import { User } from '../users/entities/user.entity.js';
import { ValidRoles } from '../users/enums/valid-roles.enum.js';
import {
  AssignOperatorDto,
  CreatePickupDto,
  PickupsQueryDto,
  ReschedulePickupDto,
  UpdatePickupStatusDto,
} from './dto/pickup.dto.js';
import { Pickup } from './entities/pickup.entity.js';
import { PickupsService } from './pickups.service.js';

/** 👤 Dueña: María José — "Agendar recolección" + "Seguimiento" */
@ApiTags('Pickups')
@Controller('pickups')
export class PickupsController {
  constructor(private readonly service: PickupsService) {}

  @Post()
  @Auth(ValidRoles.citizen)
  @ApiOperation({ summary: 'Agendar recolección a domicilio' })
  @ApiCreatedResponse({ type: Pickup })
  @ApiBadRequestResponse({
    description:
      'Fecha fuera de rango (hoy a 14 días), categoría repetida/inexistente o body inválido',
  })
  @ApiNotFoundResponse({ description: 'La dirección no es mía' })
  create(@Body() dto: CreatePickupDto, @GetUser() user: User) {
    return this.service.create(dto, user);
  }

  @Get()
  @Auth()
  @ApiOperation({
    summary: 'Mis recolecciones (operator: asignadas, admin: todas)',
  })
  @ApiOkResponse({ type: PaginatedResponseDto(Pickup) })
  findAll(@Query() query: PickupsQueryDto, @GetUser() user: User) {
    return this.service.findAll(query, user);
  }

  @Get(':id')
  @Auth()
  @ApiOperation({ summary: 'Detalle + línea de tiempo de estados' })
  @ApiOkResponse({ type: Pickup })
  @ApiNotFoundResponse({ description: 'No existe o no es mía/asignada' })
  findOne(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User) {
    return this.service.findOne(id, user);
  }

  @Patch(':id')
  @Auth(ValidRoles.citizen)
  @ApiOperation({ summary: 'Reagendar (solo si está SCHEDULED)' })
  @ApiOkResponse({ type: Pickup })
  @ApiBadRequestResponse({
    description: 'Ya salió, fecha inválida o no se envió ningún cambio',
  })
  @ApiNotFoundResponse({ description: 'No existe o no es mía' })
  reschedule(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReschedulePickupDto,
    @GetUser() user: User,
  ) {
    return this.service.reschedule(id, dto, user);
  }

  @Patch(':id/cancel')
  @Auth()
  @ApiOperation({ summary: 'Cancelar recolección (dueño o admin)' })
  @ApiOkResponse({ type: Pickup })
  @ApiBadRequestResponse({ description: 'Ya fue recogida o finalizada' })
  @ApiNotFoundResponse({ description: 'No existe o no es mía' })
  cancel(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User) {
    return this.service.cancel(id, user);
  }

  @Patch(':id/status')
  @Auth(ValidRoles.operator, ValidRoles.admin)
  @ApiOperation({
    summary: '[operator|admin] Avanzar estado (máquina de estados)',
    description:
      'SCHEDULED → ON_THE_WAY → PICKED_UP → DELIVERED (+EcoPuntos). Se puede cancelar desde SCHEDULED u ON_THE_WAY.',
  })
  @ApiOkResponse({ type: Pickup })
  @ApiBadRequestResponse({ description: 'Transición no permitida' })
  @ApiNotFoundResponse({ description: 'Recolección no encontrada' })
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
  @ApiOkResponse({ type: Pickup })
  @ApiBadRequestResponse({
    description: 'Finalizada, usuario sin rol operator o inactivo',
  })
  @ApiNotFoundResponse({ description: 'Recolección u operador no existe' })
  assignOperator(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignOperatorDto,
  ) {
    return this.service.assignOperator(id, dto);
  }
}
