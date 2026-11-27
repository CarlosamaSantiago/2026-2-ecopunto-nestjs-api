import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import {
  Paginated,
  paginate,
} from '../common/interfaces/paginated.interface.js';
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
 * award()/spend() corren en TRANSACCIÓN: insertan EcoPointTransaction
 * + actualizan user.ecoPoints. Reciben un EntityManager opcional para unirse a
 * una transacción que ya abrió quien llama.
 *
 * En ambos métodos `amount` se manda POSITIVO; spend() lo guarda negativo.
 */
@Injectable()
export class EcoPointsService {
  constructor(
    @InjectRepository(EcoPointTransaction)
    private readonly txRepository: Repository<EcoPointTransaction>,
  ) {}

  async award(
    input: AwardPointsInput,
    manager?: EntityManager,
  ): Promise<EcoPointTransaction> {
    this.assertPositive(input.amount);
    return this.inTransaction(manager, (m) =>
      this.move(m, input, input.amount),
    );
  }

  /** 400 si no alcanza el saldo. */
  async spend(
    input: AwardPointsInput,
    manager?: EntityManager,
  ): Promise<EcoPointTransaction> {
    this.assertPositive(input.amount);
    return this.inTransaction(manager, (m) =>
      this.move(m, input, -input.amount),
    );
  }

  /** Historial del perfil (más reciente primero). */
  async findTransactions(
    user: User,
    { page, limit }: PaginationDto,
  ): Promise<Paginated<EcoPointTransaction>> {
    const [data, total] = await this.txRepository.findAndCount({
      where: { user: { id: user.id } },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return paginate(data, total, page, limit);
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

  // ---------------------------------------------------------------------------

  private assertPositive(amount: number) {
    if (!Number.isInteger(amount) || amount <= 0) {
      throw new BadRequestException(
        'La cantidad de EcoPuntos debe ser un entero positivo',
      );
    }
  }

  /** Usa la transacción de quien llama o abre una nueva. */
  private inTransaction<T>(
    manager: EntityManager | undefined,
    work: (m: EntityManager) => Promise<T>,
  ): Promise<T> {
    return manager
      ? work(manager)
      : this.txRepository.manager.transaction(work);
  }

  /** Mueve el saldo (delta + o -) y deja el registro en el libro contable. */
  private async move(
    m: EntityManager,
    input: AwardPointsInput,
    delta: number,
  ): Promise<EcoPointTransaction> {
    // Bloqueo de fila: dos canjes simultáneos no pueden gastar el mismo saldo.
    const user = await m.findOne(User, {
      where: { id: input.userId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!user) throw new NotFoundException(`Usuario ${input.userId} no existe`);

    if (user.ecoPoints + delta < 0) {
      throw new BadRequestException(
        `EcoPuntos insuficientes: tienes ${user.ecoPoints} y necesitas ${-delta}`,
      );
    }

    await m.update(
      User,
      { id: user.id },
      { ecoPoints: user.ecoPoints + delta },
    );

    const tx = m.create(EcoPointTransaction, {
      user: { id: user.id },
      amount: delta,
      type: input.type,
      description: input.description,
      referenceId: input.referenceId ?? null,
    });
    return m.save(tx);
  }
}
