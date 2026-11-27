import { Injectable, NotImplementedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../users/entities/user.entity.js';
import { CreateRewardDto, UpdateRewardDto } from './dto/reward.dto.js';
import { Redemption } from './entities/redemption.entity.js';
import { Reward } from './entities/reward.entity.js';
import { EcoPointsService } from './eco-points.service.js';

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

/** 👤 Dueña: María José */
@Injectable()
export class RewardsService {
  constructor(
    @InjectRepository(Reward)
    private readonly rewardRepository: Repository<Reward>,
    @InjectRepository(Redemption)
    private readonly redemptionRepository: Repository<Redemption>,
    private readonly ecoPointsService: EcoPointsService,
  ) {}

  /** Catálogo activo, ordenado por costo. */
  findAll(): Promise<Reward[]> {
    throw new NotImplementedException('TODO(María José)');
  }

  create(_dto: CreateRewardDto): Promise<Reward> {
    throw new NotImplementedException('TODO(María José)');
  }

  update(_id: string, _dto: UpdateRewardDto): Promise<Reward> {
    throw new NotImplementedException('TODO(María José)');
  }

  remove(_id: string): Promise<void> {
    throw new NotImplementedException('TODO(María José)');
  }

  /**
   * Canjear: en UNA transacción -> validar stock y saldo, ecoPointsService.spend(),
   * descontar stock, crear Redemption con código único (ej. ECO-XXXX-XXXX).
   */
  redeem(_rewardId: string, _user: User): Promise<Redemption> {
    throw new NotImplementedException('TODO(María José)');
  }

  findMyRedemptions(_user: User): Promise<Redemption[]> {
    throw new NotImplementedException('TODO(María José)');
  }

  /** Saldo + nivel + impacto (pickups DELIVERED + drop-offs) + contadores del perfil. */
  getSummary(_user: User): Promise<RewardsSummary> {
    throw new NotImplementedException('TODO(María José)');
  }
}
