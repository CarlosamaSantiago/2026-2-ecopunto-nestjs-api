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
import { GetUser } from '../auth/decorators/get-user.decorator.js';
import { User } from '../users/entities/user.entity.js';
import { AddressesService } from './addresses.service.js';
import { CreateAddressDto, UpdateAddressDto } from './dto/address.dto.js';

/** 👤 Dueño: Joshua — "Mis direcciones" */
@ApiTags('Addresses')
@Auth()
@Controller('addresses')
export class AddressesController {
  constructor(private readonly service: AddressesService) {}

  @Get()
  @ApiOperation({ summary: 'Mis direcciones' })
  findMine(@GetUser() user: User) {
    return this.service.findMine(user);
  }

  @Post()
  @ApiOperation({ summary: 'Agregar dirección' })
  create(@Body() dto: CreateAddressDto, @GetUser() user: User) {
    return this.service.create(dto, user);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Editar dirección' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAddressDto,
    @GetUser() user: User,
  ) {
    return this.service.update(id, dto, user);
  }

  @Patch(':id/default')
  @ApiOperation({ summary: 'Marcar como predeterminada' })
  setDefault(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User) {
    return this.service.setDefault(id, user);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Eliminar dirección' })
  remove(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User) {
    return this.service.remove(id, user);
  }
}
