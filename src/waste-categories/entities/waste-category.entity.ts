import { ApiProperty } from '@nestjs/swagger';
import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity.js';

/**
 * Tipo de residuo que maneja EcoPunto: pilas, electrónicos, aceite usado.
 * Es una tabla (y no un enum) para que el admin pueda agregar más sin redeploy.
 */
@Entity('waste_categories')
export class WasteCategory extends BaseEntity {
  @ApiProperty({ example: 'aceite' })
  @Column('text', { unique: true })
  slug: string;

  @ApiProperty({ example: 'Aceite de cocina usado' })
  @Column('text')
  name: string;

  @ApiProperty({ example: 'En botella plástica bien cerrada' })
  @Column('text')
  description: string;

  @ApiProperty({
    example:
      'Entrega el aceite frío en una botella plástica bien cerrada. 1 litro puede contaminar 40.000 L de agua.',
  })
  @Column('text')
  deliveryInstructions: string;

  /** Nombre del ícono que usa el front (ej. "battery", "smartphone", "droplet"). */
  @ApiProperty({ example: 'droplet' })
  @Column('text')
  icon: string;

  /** EcoPuntos que gana el usuario por una recolección/entrega de esta categoría. */
  @ApiProperty({ example: 50 })
  @Column('int', { default: 50 })
  pointsReward: number;

  @ApiProperty()
  @Column('bool', { default: true })
  isActive: boolean;
}
