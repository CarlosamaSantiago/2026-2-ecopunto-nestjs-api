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
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Auth } from '../auth/decorators/auth.decorator.js';
import { ValidRoles } from '../users/enums/valid-roles.enum.js';
import {
  CreateWasteCategoryDto,
  UpdateWasteCategoryDto,
} from './dto/waste-category.dto.js';
import { WasteCategoriesService } from './waste-categories.service.js';

/** 👤 Dueño: Joshua */
@ApiTags('Waste categories')
@Controller('waste-categories')
export class WasteCategoriesController {
  constructor(private readonly service: WasteCategoriesService) {}

  @Get()
  @ApiOperation({
    summary: 'Listar categorías (público): pilas, electrónicos, aceite',
  })
  findAll() {
    return this.service.findAll();
  }

  @Get(':term')
  @ApiOperation({ summary: 'Ver categoría por slug o id (público)' })
  findOne(@Param('term') term: string) {
    return this.service.findOne(term);
  }

  @Post()
  @Auth(ValidRoles.admin)
  @ApiOperation({ summary: '[admin] Crear categoría' })
  create(@Body() dto: CreateWasteCategoryDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  @Auth(ValidRoles.admin)
  @ApiOperation({ summary: '[admin] Editar categoría' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateWasteCategoryDto,
  ) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @Auth(ValidRoles.admin)
  @ApiOperation({ summary: '[admin] Desactivar categoría' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.remove(id);
  }
}
