import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Auth } from '../auth/decorators/auth.decorator.js';
import { GetUser } from '../auth/decorators/get-user.decorator.js';
import { PaginatedResponseDto } from '../common/dto/paginated-response.dto.js';
import { PaginationDto } from '../common/dto/pagination.dto.js';
import { User } from '../users/entities/user.entity.js';
import {
  UnreadCountDto,
  UpdatedCountDto,
} from './dto/notification-response.dto.js';
import { Notification } from './entities/notification.entity.js';
import { NotificationsService } from './notifications.service.js';

/** 👤 Dueña: María José — campanita del inicio */
@ApiTags('Notifications')
@Auth()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'Mis notificaciones (más recientes primero)' })
  @ApiOkResponse({ type: PaginatedResponseDto(Notification) })
  findMine(@GetUser() user: User, @Query() pagination: PaginationDto) {
    return this.service.findMine(user, pagination);
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Cantidad sin leer (punto naranja de la campana)' })
  @ApiOkResponse({ type: UnreadCountDto })
  countUnread(@GetUser() user: User) {
    return this.service.countUnread(user);
  }

  @Patch('read-all')
  @ApiOperation({ summary: 'Marcar todas como leídas' })
  @ApiOkResponse({ type: UpdatedCountDto })
  markAllAsRead(@GetUser() user: User) {
    return this.service.markAllAsRead(user);
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Marcar una como leída' })
  @ApiOkResponse({ type: Notification })
  @ApiNotFoundResponse({ description: 'No existe o es de otro usuario' })
  markAsRead(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User) {
    return this.service.markAsRead(id, user);
  }
}
