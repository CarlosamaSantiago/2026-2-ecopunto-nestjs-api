import { Injectable, NotImplementedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Paginated } from '../common/interfaces/paginated.interface.js';
import { PaginationDto } from '../common/dto/pagination.dto.js';
import { User } from '../users/entities/user.entity.js';
import { EcoPointTransaction } from './entities/eco-point-transaction.entity.js';
import { ECO_LEVELS, EcoPointTransactionType } from './enums/rewards.enums.js';

export interface AwardPointsInput {
  userId: string;
  amount: number;
  type: EcoPointTransactionType;
  description: string;
  referenceId?: string;
}

/**
 * 👤 Dueña: María José
 *
 * ÚNICO lugar donde se mueven EcoPuntos. Lo usan:
 *  - PickupsService (al entregar una recolección)
 *  - CollectionPointsService (al registrar un drop-off)  ← Joshua
 *  - RewardsService (al canjear)
 *
 * award()/spend() deben correr en TRANSACCIÓN: insertar EcoPointTransaction
 * + actualizar user.ecoPoints. Reciben un EntityManager opcional para unirse a
 * una transacción que ya abrió quien llama.
 */
@Injectable()
export class EcoPointsService {
  constructor(
    @InjectRepository(EcoPointTransaction)
    private readonly txRepository: Repository<EcoPointTransaction>,
  ) {}

  award(
    _input: AwardPointsInput,
    _manager?: EntityManager,
  ): Promise<EcoPointTransaction> {
    throw new NotImplementedException('TODO(María José)');
  }

  /** 400 si no alcanza el saldo. */
  spend(
    _input: AwardPointsInput,
    _manager?: EntityManager,
  ): Promise<EcoPointTransaction> {
    throw new NotImplementedException('TODO(María José)');
  }

  /** Historial del perfil (más reciente primero). */
  findTransactions(
    _user: User,
    _pagination: PaginationDto,
  ): Promise<Paginated<EcoPointTransaction>> {
    throw new NotImplementedException('TODO(María José)');
  }

  /** Función pura ya lista: nivel actual y cuánto falta para el siguiente. */
  getLevel(points: number) {
    const index = ECO_LEVELS.findLastIndex((l) => points >= l.minPoints);
    const current = ECO_LEVELS[Math.max(index, 0)];
    const next = ECO_LEVELS[index + 1] ?? null;
    return {
      name: current.name,
      next: next?.name ?? null,
      pointsToNext: next ? next.minPoints - points : 0,
    };
  }
}
