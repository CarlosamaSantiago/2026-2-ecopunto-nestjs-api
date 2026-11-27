import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Column, Entity, ManyToOne, type Relation } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity.js';
import { User } from '../../users/entities/user.entity.js';
import { EcoPointTransactionType } from '../enums/rewards.enums.js';

/**
 * Libro contable de EcoPuntos. user.ecoPoints SIEMPRE debe ser la suma de
 * sus transacciones. Nunca modifiquen user.ecoPoints directamente:
 * usen EcoPointsService.award() / spend().
 */
@Entity('eco_point_transactions')
export class EcoPointTransaction extends BaseEntity {
  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  user: Relation<User>;

  /** Positivo = gana, negativo = gasta. */
  @ApiProperty({ example: 50 })
  @Column('int')
  amount: number;

  @ApiProperty({ enum: EcoPointTransactionType })
  @Column('enum', { enum: EcoPointTransactionType })
  type: EcoPointTransactionType;

  @ApiProperty({ example: 'Recolección a domicilio · Pilas' })
  @Column('text')
  description: string;

  /** id del pickup / drop-off / redemption que originó el movimiento. */
  @ApiPropertyOptional({ format: 'uuid' })
  @Column('uuid', { nullable: true })
  referenceId?: string | null;
}
