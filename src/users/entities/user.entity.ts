import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  BeforeInsert,
  BeforeUpdate,
  Column,
  Entity,
  OneToMany,
  type Relation,
} from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity.js';
import { ValidRoles } from '../enums/valid-roles.enum.js';
import { Address } from '../../addresses/entities/address.entity.js';
import { Pickup } from '../../pickups/entities/pickup.entity.js';
import { CollectionPoint } from '../../collection-points/entities/collection-point.entity.js';
import { Notification } from '../../notifications/entities/notification.entity.js';

@Entity('users')
export class User extends BaseEntity {
  @ApiProperty({ example: 'Camila Rodríguez' })
  @Column('text')
  fullName: string;

  @ApiProperty({ example: 'camila@ecopunto.co' })
  @Column('text', { unique: true })
  email: string;

  /** select:false => nunca sale en un find() a menos que se pida explícitamente. */
  @Column('text', { select: false })
  password?: string;

  @ApiPropertyOptional({ example: '+57 300 000 0000' })
  @Column('text', { nullable: true })
  phone?: string | null;

  @ApiProperty({ enum: ValidRoles, isArray: true })
  @Column('text', { array: true, default: [ValidRoles.citizen] })
  roles: ValidRoles[];

  @ApiProperty()
  @Column('bool', { default: true })
  isActive: boolean;

  /** Saldo actual de EcoPuntos. Se mueve SOLO a través de EcoPointsService. */
  @ApiProperty({ example: 1250 })
  @Column('int', { default: 0 })
  ecoPoints: number;

  // ---------- 2FA (TOTP) ----------
  @ApiProperty()
  @Column('bool', { default: false })
  twoFactorEnabled: boolean;

  @Column('text', { nullable: true, select: false })
  twoFactorSecret?: string | null;

  /**
   * Se incrementa en cada logout. El JWT lleva la versión con la que se firmó;
   * si no coincide, el token queda invalidado (logout real sin lista negra).
   */
  @Column('int', { default: 0, select: false })
  tokenVersion?: number;

  // ---------- Relaciones ----------
  @OneToMany(() => Address, (address) => address.user)
  addresses?: Relation<Address[]>;

  @OneToMany(() => Pickup, (pickup) => pickup.user)
  pickups?: Relation<Pickup[]>;

  /** Puntos de acopio que este usuario opera (solo rol operator). */
  @OneToMany(() => CollectionPoint, (point) => point.operator)
  operatedPoints?: Relation<CollectionPoint[]>;

  @OneToMany(() => Notification, (n) => n.user)
  notifications?: Relation<Notification[]>;

  @BeforeInsert()
  @BeforeUpdate()
  normalizeEmail() {
    if (this.email) this.email = this.email.toLowerCase().trim();
  }
}
