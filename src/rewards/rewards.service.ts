import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { randomInt } from 'node:crypto';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { DropOff } from '../collection-points/entities/drop-off.entity.js';
import { NotificationType } from '../notifications/enums/notification-type.enum.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { Pickup } from '../pickups/entities/pickup.entity.js';
import { PickupStatus } from '../pickups/enums/pickup.enums.js';
import { User } from '../users/entities/user.entity.js';
import { CreateRewardDto, UpdateRewardDto } from './dto/reward.dto.js';
import { Redemption } from './entities/redemption.entity.js';
import { Reward } from './entities/reward.entity.js';
import { EcoPointsService } from './eco-points.service.js';
import {
  BAGS_PER_PICKUP_QUANTITY,
  EcoPointTransactionType,
  REDEMPTION_CODE_ALPHABET,
  UNITS_PER_BAG,
  WATER_LITERS_PER_OIL_LITER,
} from './enums/rewards.enums.js';

/** Datos de la pantalla "Mis recompensas". */
export interface RewardsSummary {
  ecoPoints: number;
  level: ReturnType<EcoPointsService['getLevel']>;
  impact: {
    batteries: number; // pilas recicladas
    oilLiters: number; // litros de aceite
    electronics: number; // aparatos
    waterProtectedLiters: number; // oilLiters * 40.000
  };
  stats: { pickups: number; pointsVisited: number; coupons: number };
}

/** Genera un código tipo ECO-7F3K-91QZ. */
export function generateRedemptionCode(): string {
  const block = () =>
    Array.from(
      { length: 4 },
      () =>
        REDEMPTION_CODE_ALPHABET[randomInt(REDEMPTION_CODE_ALPHABET.length)],
    ).join('');
  return `ECO-${block()}-${block()}`;
}

/** 👤 Dueña: María José */
@Injectable()
export class RewardsService {
  constructor(
    @InjectRepository(Reward)
    private readonly rewardRepository: Repository<Reward>,
    @InjectRepository(Redemption)
    private readonly redemptionRepository: Repository<Redemption>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly ecoPointsService: EcoPointsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  /** Catálogo activo, ordenado por costo. */
  findAll(): Promise<Reward[]> {
    return this.rewardRepository.find({
      where: { isActive: true },
      order: { cost: 'ASC' },
    });
  }

  create(dto: CreateRewardDto): Promise<Reward> {
    return this.rewardRepository.save(this.rewardRepository.create(dto));
  }

  async update(id: string, dto: UpdateRewardDto): Promise<Reward> {
    const reward = await this.rewardRepository.preload(
      Object.assign({ id }, dto),
    );
    if (!reward) throw new NotFoundException(`Cupón ${id} no encontrado`);
    return this.rewardRepository.save(reward);
  }

  /** Soft delete: los canjes viejos siguen apuntando al cupón. */
  async remove(id: string): Promise<void> {
    const reward = await this.rewardRepository.findOneBy({ id });
    if (!reward) throw new NotFoundException(`Cupón ${id} no encontrado`);
    reward.isActive = false;
    await this.rewardRepository.save(reward);
  }

  /**
   * Canjear: en UNA transacción -> validar stock y saldo, ecoPointsService.spend(),
   * descontar stock, crear Redemption con código único (ej. ECO-XXXX-XXXX).
   */
  async redeem(rewardId: string, user: User): Promise<Redemption> {
    return this.dataSource.transaction(async (m) => {
      // Bloqueo para que dos personas no se lleven la última unidad.
      const reward = await m.findOne(Reward, {
        where: { id: rewardId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!reward || !reward.isActive) {
        throw new NotFoundException(`Cupón ${rewardId} no encontrado`);
      }
      const hasStock = reward.stock !== null && reward.stock !== undefined;
      if (hasStock && reward.stock! <= 0) {
        throw new BadRequestException('Este cupón está agotado');
      }

      const redemption = await m.save(
        m.create(Redemption, {
          user: { id: user.id },
          reward,
          cost: reward.cost,
          code: await this.uniqueCode(m),
        }),
      );

      // Lanza 400 si no alcanza el saldo -> se revierte todo.
      await this.ecoPointsService.spend(
        {
          userId: user.id,
          amount: reward.cost,
          type: EcoPointTransactionType.REDEMPTION,
          description: `Canje · ${reward.title}`,
          referenceId: redemption.id,
        },
        m,
      );

      if (hasStock) {
        await m.update(Reward, { id: reward.id }, { stock: reward.stock! - 1 });
      }

      await this.notificationsService.notify(
        {
          userId: user.id,
          type: NotificationType.REWARD,
          title: 'Canjeaste tu cupón',
          body: `${reward.title}: muestra el código ${redemption.code} en el comercio.`,
          data: { redemptionId: redemption.id, code: redemption.code },
        },
        m,
      );

      return redemption;
    });
  }

  findMyRedemptions(user: User): Promise<Redemption[]> {
    return this.redemptionRepository.find({
      where: { user: { id: user.id } },
      order: { createdAt: 'DESC' },
    });
  }

  /** Saldo + nivel + impacto (pickups DELIVERED + drop-offs) + contadores del perfil. */
  async getSummary(user: User): Promise<RewardsSummary> {
    const [fresh, pickups, dropOffs, coupons] = await Promise.all([
      this.dataSource.getRepository(User).findOne({
        where: { id: user.id },
        select: { id: true, ecoPoints: true },
      }),
      this.dataSource.getRepository(Pickup).find({
        where: { user: { id: user.id }, status: PickupStatus.DELIVERED },
      }),
      this.dataSource.getRepository(DropOff).find({
        where: { user: { id: user.id } },
        relations: { point: true },
      }),
      this.redemptionRepository.count({ where: { user: { id: user.id } } }),
    ]);

    const totals: Record<string, number> = {};
    const add = (slug: string, qty: number) => {
      totals[slug] = (totals[slug] ?? 0) + qty;
    };
    for (const pickup of pickups) {
      for (const item of pickup.items) {
        const bags = BAGS_PER_PICKUP_QUANTITY[item.quantity] ?? 1;
        add(
          item.category.slug,
          bags * (UNITS_PER_BAG[item.category.slug] ?? 1),
        );
      }
    }
    for (const dropOff of dropOffs) {
      add(dropOff.category.slug, Number(dropOff.quantity));
    }

    const oilLiters = Math.round(totals['aceite'] ?? 0);
    const ecoPoints = fresh?.ecoPoints ?? user.ecoPoints;

    return {
      ecoPoints,
      level: this.ecoPointsService.getLevel(ecoPoints),
      impact: {
        batteries: Math.round(totals['pilas'] ?? 0),
        oilLiters,
        electronics: Math.round(totals['electronicos'] ?? 0),
        waterProtectedLiters: oilLiters * WATER_LITERS_PER_OIL_LITER,
      },
      stats: {
        pickups: pickups.length,
        pointsVisited: new Set(dropOffs.map((d) => d.point?.id)).size,
        coupons,
      },
    };
  }

  // ---------------------------------------------------------------------------

  /** Reintenta si (muy rara vez) el código ya existe. */
  private async uniqueCode(m: EntityManager, attempts = 5): Promise<string> {
    for (let i = 0; i < attempts; i++) {
      const code = generateRedemptionCode();
      if (!(await m.exists(Redemption, { where: { code } }))) return code;
    }
    throw new ConflictException(
      'No se pudo generar el código, intenta de nuevo',
    );
  }
}
