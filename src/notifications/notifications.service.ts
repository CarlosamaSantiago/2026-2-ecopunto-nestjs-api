import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { PaginationDto } from '../common/dto/pagination.dto.js';
import {
  Paginated,
  paginate,
} from '../common/interfaces/paginated.interface.js';
import { User } from '../users/entities/user.entity.js';
import { Notification } from './entities/notification.entity.js';
import { NotificationType } from './enums/notification-type.enum.js';

export interface NotifyInput {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

/** 👤 Dueña: María José */
@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private readonly notificationRepository: Repository<Notification>,
  ) {}

  /** Lo llaman otros servicios (pickups, rewards). Mantener la firma. */
  notify(input: NotifyInput, manager?: EntityManager): Promise<Notification> {
    const repo = manager
      ? manager.getRepository(Notification)
      : this.notificationRepository;
    const notification = repo.create({
      user: { id: input.userId },
      type: input.type,
      title: input.title,
      body: input.body,
      data: input.data ?? null,
    });
    return repo.save(notification);
  }

  async findMine(
    user: User,
    { page, limit }: PaginationDto,
  ): Promise<Paginated<Notification>> {
    const [data, total] = await this.notificationRepository.findAndCount({
      where: { user: { id: user.id } },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return paginate(data, total, page, limit);
  }

  async countUnread(user: User): Promise<{ unread: number }> {
    const unread = await this.notificationRepository.count({
      where: { user: { id: user.id }, isRead: false },
    });
    return { unread };
  }

  async markAsRead(id: string, user: User): Promise<Notification> {
    const notification = await this.notificationRepository.findOne({
      where: { id, user: { id: user.id } },
    });
    if (!notification) {
      throw new NotFoundException(`Notificación ${id} no encontrada`);
    }
    if (notification.isRead) return notification;
    notification.isRead = true;
    return this.notificationRepository.save(notification);
  }

  async markAllAsRead(user: User): Promise<{ updated: number }> {
    const result = await this.notificationRepository.update(
      { user: { id: user.id }, isRead: false },
      { isRead: true },
    );
    return { updated: result.affected ?? 0 };
  }
}
