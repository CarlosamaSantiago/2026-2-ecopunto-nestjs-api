import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Column, Entity, ManyToOne, type Relation } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity.js';
import { User } from '../../users/entities/user.entity.js';
import { NotificationType } from '../enums/notification-type.enum.js';

/** Pantalla "19 Notificaciones" (campanita del inicio). */
@Entity('notifications')
export class Notification extends BaseEntity {
  @ManyToOne(() => User, (user) => user.notifications, { onDelete: 'CASCADE' })
  user: Relation<User>;

  @ApiProperty({ enum: NotificationType })
  @Column('enum', { enum: NotificationType, default: NotificationType.SYSTEM })
  type: NotificationType;

  @ApiProperty({ example: 'Tu reciclador va en camino' })
  @Column('text')
  title: string;

  @ApiProperty({ example: 'Llegará entre 10:00 y 12:00' })
  @Column('text')
  body: string;

  @ApiProperty()
  @Column('bool', { default: false })
  isRead: boolean;

  /** Datos extra para navegar desde el front (ej. { pickupId }). */
  @ApiPropertyOptional()
  @Column('jsonb', { nullable: true })
  data?: Record<string, unknown> | null;
}
