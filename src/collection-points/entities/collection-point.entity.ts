import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Column,
  Entity,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToMany,
  type Relation,
} from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity.js';
import { WasteCategory } from '../../waste-categories/entities/waste-category.entity.js';
import { User } from '../../users/entities/user.entity.js';
import { DropOff } from './drop-off.entity.js';

/** Horario de un día. day: 0 = domingo ... 6 = sábado. Horas en formato "HH:mm". */
export interface OpeningHour {
  day: number;
  opens: string;
  closes: string;
}

/** Punto de recolección / acopio (ej. "Punto Verde Unicentro"). */
@Entity('collection_points')
export class CollectionPoint extends BaseEntity {
  @ApiProperty({ example: 'EcoAcopio San Fernando' })
  @Column('text')
  name: string;

  @ApiPropertyOptional()
  @Column('text', { nullable: true })
  description?: string | null;

  @ApiProperty({ example: 'Cl. 5 # 38-12' })
  @Column('text')
  address: string;

  @ApiProperty({ example: 'San Fernando' })
  @Column('text')
  neighborhood: string;

  @ApiProperty({ example: 'Cali' })
  @Column('text', { default: 'Cali' })
  city: string;

  @ApiProperty({ example: 3.4372 })
  @Column('double precision')
  latitude: number;

  @ApiProperty({ example: -76.5441 })
  @Column('double precision')
  longitude: number;

  @ApiPropertyOptional()
  @Column('text', { nullable: true })
  phone?: string | null;

  @ApiProperty({
    example: [{ day: 1, opens: '07:00', closes: '18:00' }],
    description: 'day: 0 = domingo ... 6 = sábado',
  })
  @Column('jsonb', { default: [] })
  openingHours: OpeningHour[];

  /** Sello "Operador verificado" (validado en la prueba A/B). Solo admin lo cambia. */
  @ApiProperty()
  @Column('bool', { default: false })
  isVerified: boolean;

  @ApiProperty()
  @Column('bool', { default: true })
  isActive: boolean;

  @ApiProperty({ type: () => [WasteCategory] })
  @ManyToMany(() => WasteCategory, { eager: true })
  @JoinTable({ name: 'collection_point_categories' })
  categories: Relation<WasteCategory[]>;

  /** Usuario con rol operator que administra el punto (opcional). */
  @ManyToOne(() => User, (user) => user.operatedPoints, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  operator?: Relation<User> | null;

  @OneToMany(() => DropOff, (d) => d.point)
  dropOffs?: Relation<DropOff[]>;
}
