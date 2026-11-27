import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Column, Entity, ManyToOne, type Relation } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity.js';
import { User } from '../../users/entities/user.entity.js';

/** "Mis direcciones": a dónde llega el reciclador en una recolección. */
@Entity('addresses')
export class Address extends BaseEntity {
  @ApiProperty({ example: 'Casa' })
  @Column('text')
  label: string;

  @ApiProperty({ example: 'Cl. 13 # 66-40, apto 502' })
  @Column('text')
  line: string;

  @ApiPropertyOptional({ example: 'Limonar' })
  @Column('text', { nullable: true })
  neighborhood?: string | null;

  @ApiProperty({ example: 'Cali' })
  @Column('text', { default: 'Cali' })
  city: string;

  @ApiPropertyOptional()
  @Column('double precision', { nullable: true })
  latitude?: number | null;

  @ApiPropertyOptional()
  @Column('double precision', { nullable: true })
  longitude?: number | null;

  @ApiProperty()
  @Column('bool', { default: false })
  isDefault: boolean;

  @ManyToOne(() => User, (user) => user.addresses, { onDelete: 'CASCADE' })
  user: Relation<User>;
}
