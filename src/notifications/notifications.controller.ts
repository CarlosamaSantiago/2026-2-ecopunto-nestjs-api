import {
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
import { PaginationDto } from '../common/dto/pagination.dto.js';
import { User } from '../users/entities/user.entity.js';
import { NotificationsService } from './notifications.service.js';

/** 👤 Dueña: María José — campanita del inicio */
@ApiTags('Notifications')
@Auth()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'Mis notificaciones (más recientes primero)' })
  findMine(@GetUser() user: User, @Query() pagination: PaginationDto) {
    return this.service.findMine(user, pagination);
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Cantidad sin leer (punto naranja de la campana)' })
  countUnread(@GetUser() user: User) {
    return this.service.countUnread(user);
  }

  @Patch('read-all')
  @ApiOperation({ summary: 'Marcar todas como leídas' })
  markAllAsRead(@GetUser() user: User) {
    return this.service.markAllAsRead(user);
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Marcar una como leída' })
  markAsRead(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User) {
    return this.service.markAsRead(id, user);
  }
}
