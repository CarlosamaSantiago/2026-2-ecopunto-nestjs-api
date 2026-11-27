import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Column, Entity, ManyToOne, type Relation } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity.js';
import { User } from '../../users/entities/user.entity.js';
import { PickupStatus } from '../enums/pickup.enums.js';
import { Pickup } from './pickup.entity.js';

/** Línea de tiempo del seguimiento: cada cambio de estado queda registrado. */
@Entity('pickup_status_logs')
export class PickupStatusLog extends BaseEntity {
  @ManyToOne(() => Pickup, (pickup) => pickup.statusHistory, {
    onDelete: 'CASCADE',
  })
  pickup: Relation<Pickup>;

  @ApiProperty({ enum: PickupStatus })
  @Column('enum', { enum: PickupStatus })
  status: PickupStatus;

  @ApiPropertyOptional()
  @Column('text', { nullable: true })
  note?: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  changedBy?: Relation<User> | null;
}
