import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity.js';

/** Cupón/beneficio del catálogo "Canjea tus puntos". */
@Entity('rewards')
export class Reward extends BaseEntity {
  @ApiProperty({ example: '10% en supermercado' })
  @Column('text')
  title: string;

  @ApiPropertyOptional()
  @Column('text', { nullable: true })
  description?: string | null;

  @ApiProperty({ example: 500 })
  @Column('int')
  cost: number;

  @ApiPropertyOptional({ example: 'Supermercado aliado' })
  @Column('text', { nullable: true })
  partner?: string | null;

  @ApiProperty({ example: 'tag' })
  @Column('text', { default: 'gift' })
  icon: string;

  /** null = ilimitado. */
  @ApiPropertyOptional({ example: 100 })
  @Column('int', { nullable: true })
  stock?: number | null;

  @ApiProperty()
  @Column('bool', { default: true })
  isActive: boolean;
}
