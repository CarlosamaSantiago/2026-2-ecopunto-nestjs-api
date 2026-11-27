import { ApiProperty } from '@nestjs/swagger';
import { Column, Entity, ManyToOne, type Relation } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity.js';
import { WasteCategory } from '../../waste-categories/entities/waste-category.entity.js';
import { PickupQuantity } from '../enums/pickup.enums.js';
import { Pickup } from './pickup.entity.js';

/** Qué se entrega en una recolección (una fila por categoría). */
@Entity('pickup_items')
export class PickupItem extends BaseEntity {
  @ManyToOne(() => Pickup, (pickup) => pickup.items, { onDelete: 'CASCADE' })
  pickup: Relation<Pickup>;

  @ApiProperty({ type: () => WasteCategory })
  @ManyToOne(() => WasteCategory, { eager: true })
  category: Relation<WasteCategory>;

  @ApiProperty({ enum: PickupQuantity })
  @Column('enum', { enum: PickupQuantity })
  quantity: PickupQuantity;
}
