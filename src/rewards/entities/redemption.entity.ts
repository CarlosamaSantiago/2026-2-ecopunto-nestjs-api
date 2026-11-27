import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Column, Entity, ManyToOne, type Relation } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity.js';
import { User } from '../../users/entities/user.entity.js';
import { Reward } from './reward.entity.js';

/** Canje de un cupón por parte de un usuario. */
@Entity('redemptions')
export class Redemption extends BaseEntity {
  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  user: Relation<User>;

  @ApiProperty({ type: () => Reward })
  @ManyToOne(() => Reward, { eager: true, onDelete: 'CASCADE' })
  reward: Relation<Reward>;

  /** Costo pagado (copia, por si cambia el precio del cupón después). */
  @ApiProperty({ example: 500 })
  @Column('int')
  cost: number;

  /** Código que el usuario muestra en el comercio. */
  @ApiProperty({ example: 'ECO-7F3K-91QZ' })
  @Column('text', { unique: true })
  code: string;

  @ApiPropertyOptional()
  @Column('timestamptz', { nullable: true })
  usedAt?: Date | null;
}
