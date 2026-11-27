import { ApiProperty } from '@nestjs/swagger';
import { Column, Entity, ManyToOne, type Relation } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity.js';
import { User } from '../../users/entities/user.entity.js';
import { WasteCategory } from '../../waste-categories/entities/waste-category.entity.js';
import { CollectionPoint } from './collection-point.entity.js';

/**
 * "Entrega en punto": el ciudadano lleva sus residuos al punto y el operador
 * la registra. Da EcoPuntos y alimenta las estadísticas de impacto.
 */
@Entity('drop_offs')
export class DropOff extends BaseEntity {
  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  user: Relation<User>;

  @ManyToOne(() => CollectionPoint, (p) => p.dropOffs, { onDelete: 'CASCADE' })
  point: Relation<CollectionPoint>;

  @ManyToOne(() => WasteCategory, { eager: true })
  category: Relation<WasteCategory>;

  /** Unidades (pilas), litros (aceite) o aparatos (electrónicos). */
  @ApiProperty({ example: 3 })
  @Column('numeric', {
    precision: 10,
    scale: 2,
    transformer: { to: (v: number) => v, from: (v: string) => Number(v) },
  })
  quantity: number;

  @ApiProperty({ example: 80 })
  @Column('int', { default: 0 })
  pointsAwarded: number;

  /** Operador/admin que registró la entrega. */
  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  registeredBy?: Relation<User> | null;
}
