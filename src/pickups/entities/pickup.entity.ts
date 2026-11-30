import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Column, Entity, ManyToOne, OneToMany, type Relation } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity.js';
import { User } from '../../users/entities/user.entity.js';
import { Address } from '../../addresses/entities/address.entity.js';
import {
  PICKUP_FEE_COP,
  PickupStatus,
  TimeSlot,
} from '../enums/pickup.enums.js';
import { PickupItem } from './pickup-item.entity.js';
import { PickupStatusLog } from './pickup-status-log.entity.js';

/** Recolección a domicilio agendada por un ciudadano. */
@Entity('pickups')
export class Pickup extends BaseEntity {
  @ManyToOne(() => User, (user) => user.pickups, { onDelete: 'CASCADE' })
  user: Relation<User>;

  @ManyToOne(() => Address, { nullable: true, onDelete: 'SET NULL' })
  address?: Relation<Address> | null;

  /** Copia de la dirección al agendar (si borran la dirección, el historial no se pierde). */
  @ApiProperty({ example: 'Cl. 13 # 66-40, apto 502' })
  @Column('text')
  addressLine: string;

  /** Reciclador / operador asignado. */
  @ApiPropertyOptional({ type: () => User, nullable: true })
  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  operator?: Relation<User> | null;

  @ApiProperty({ example: '2026-12-01', description: 'Fecha (YYYY-MM-DD)' })
  @Column('date')
  scheduledDate: string;

  @ApiProperty({ enum: TimeSlot })
  @Column('enum', { enum: TimeSlot })
  timeSlot: TimeSlot;

  @ApiPropertyOptional({ example: 'Dejar en portería, preguntar por Camila' })
  @Column('text', { nullable: true })
  notes?: string | null;

  @ApiProperty({ example: PICKUP_FEE_COP })
  @Column('int', { default: PICKUP_FEE_COP })
  fee: number;

  @ApiProperty({ enum: PickupStatus })
  @Column('enum', { enum: PickupStatus, default: PickupStatus.SCHEDULED })
  status: PickupStatus;

  @ApiProperty({ example: 50 })
  @Column('int', { default: 0 })
  pointsAwarded: number;

  @ApiProperty({ type: () => [PickupItem] })
  @OneToMany(() => PickupItem, (item) => item.pickup, {
    cascade: true,
    eager: true,
  })
  items: Relation<PickupItem[]>;

  @ApiPropertyOptional({
    type: () => [PickupStatusLog],
    description: 'Línea de tiempo (solo en el detalle), ordenada por fecha',
  })
  @OneToMany(() => PickupStatusLog, (log) => log.pickup, { cascade: true })
  statusHistory?: Relation<PickupStatusLog[]>;
}
