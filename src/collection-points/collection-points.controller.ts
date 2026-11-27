import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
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
import { CollectionPointsService } from './collection-points.service.js';
import {
  CollectionPointsQueryDto,
  CreateCollectionPointDto,
  CreateDropOffDto,
  NearbyPointsQueryDto,
  UpdateCollectionPointDto,
  VerifyCollectionPointDto,
} from './dto/collection-point.dto.js';

/** 👤 Dueño: Joshua */
@ApiTags('Collection points')
@Controller('collection-points')
export class CollectionPointsController {
  constructor(private readonly service: CollectionPointsService) {}

  @Get()
  @ApiOperation({ summary: 'Listar puntos (público, paginado, filtros)' })
  findAll(@Query() query: CollectionPointsQueryDto) {
    return this.service.findAll(query);
  }

  // OJO: /nearby va ANTES de /:id para que Nest no lo confunda con un id.
  @Get('nearby')
  @ApiOperation({
    summary: 'Puntos cercanos para una categoría (el recomendador)',
  })
  findNearby(@Query() query: NearbyPointsQueryDto) {
    return this.service.findNearby(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalle de un punto (público)' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @Auth(ValidRoles.admin)
  @ApiOperation({ summary: '[admin] Crear punto' })
  create(@Body() dto: CreateCollectionPointDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  @Auth(ValidRoles.admin, ValidRoles.operator)
  @ApiOperation({ summary: '[admin|operator dueño] Editar punto' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCollectionPointDto,
    @GetUser() actor: User,
  ) {
    return this.service.update(id, dto, actor);
  }

  @Patch(':id/verification')
  @Auth(ValidRoles.admin)
  @ApiOperation({ summary: '[admin] Dar/quitar sello de verificado' })
  setVerified(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VerifyCollectionPointDto,
  ) {
    return this.service.setVerified(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @Auth(ValidRoles.admin)
  @ApiOperation({ summary: '[admin] Desactivar punto' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.remove(id);
  }

  @Post(':id/drop-offs')
  @Auth(ValidRoles.admin, ValidRoles.operator)
  @ApiOperation({
    summary: '[operator|admin] Registrar entrega de un ciudadano',
  })
  registerDropOff(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateDropOffDto,
    @GetUser() actor: User,
  ) {
    return this.service.registerDropOff(id, dto, actor);
  }
}
