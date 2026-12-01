import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { AddressesService } from '../addresses/addresses.service.js';
import {
  Paginated,
  paginate,
} from '../common/interfaces/paginated.interface.js';
import { NotificationType } from '../notifications/enums/notification-type.enum.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { EcoPointsService } from '../rewards/eco-points.service.js';
import { EcoPointTransactionType } from '../rewards/enums/rewards.enums.js';
import { User } from '../users/entities/user.entity.js';
import { ValidRoles } from '../users/enums/valid-roles.enum.js';
import { UsersService } from '../users/users.service.js';
import { WasteCategoriesService } from '../waste-categories/waste-categories.service.js';
import {
  AssignOperatorDto,
  CreatePickupDto,
  PickupsQueryDto,
  ReschedulePickupDto,
  UpdatePickupStatusDto,
} from './dto/pickup.dto.js';
import { PickupStatusLog } from './entities/pickup-status-log.entity.js';
import { Pickup } from './entities/pickup.entity.js';
import { PICKUP_TRANSITIONS, PickupStatus } from './enums/pickup.enums.js';

/** Máximo de días hacia adelante para agendar. */
export const MAX_DAYS_AHEAD = 14;

/** Zona horaria de Cali: "hoy" se calcula aquí, no en UTC. */
const TIME_ZONE = 'America/Bogota';

/** Texto de la notificación al ciudadano por cada estado. */
const STATUS_MESSAGES: Record<
  PickupStatus,
  (p: Pickup) => { title: string; body: string }
> = {
  [PickupStatus.SCHEDULED]: (p) => ({
    title: 'Recolección agendada',
    body: `Te visitaremos el ${p.scheduledDate} entre ${p.timeSlot}.`,
  }),
  [PickupStatus.ON_THE_WAY]: (p) => ({
    title: 'Tu reciclador va en camino',
    body: `Llegará entre ${p.timeSlot}.`,
  }),
  [PickupStatus.PICKED_UP]: () => ({
    title: 'Recogimos tus residuos',
    body: 'Los llevaremos a un operador autorizado.',
  }),
  [PickupStatus.DELIVERED]: (p) => ({
    title: 'Tus residuos llegaron a un operador autorizado',
    body: `Ganaste +${p.pointsAwarded} EcoPuntos. ¡Gracias por reciclar!`,
  }),
  [PickupStatus.CANCELLED]: (p) => ({
    title: 'Recolección cancelada',
    body: `La recolección del ${p.scheduledDate} fue cancelada.`,
  }),
};

/**
 * 👤 Dueña: María José
 *
 * Reglas de negocio:
 *  - Solo se agenda en MIS direcciones (addressesService.findOneOwned).
 *  - scheduledDate: hoy o futuro (máx. 14 días).
 *  - Cambios de estado SOLO según PICKUP_TRANSITIONS (si no, 400).
 *  - Cada cambio crea un PickupStatusLog y una Notification al ciudadano.
 *  - Al pasar a DELIVERED: ecoPointsService.award(...) con la suma de
 *    category.pointsReward de los items; guardar pickup.pointsAwarded.
 *  - citizen ve solo los suyos; operator los asignados; admin todos.
 */
@Injectable()
export class PickupsService {
  constructor(
    @InjectRepository(Pickup)
    private readonly pickupRepository: Repository<Pickup>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly addressesService: AddressesService,
    private readonly categoriesService: WasteCategoriesService,
    private readonly usersService: UsersService,
    private readonly ecoPointsService: EcoPointsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async create(dto: CreatePickupDto, user: User): Promise<Pickup> {
    this.assertValidDate(dto.scheduledDate);

    const categoryIds = dto.items.map((i) => i.categoryId);
    if (new Set(categoryIds).size !== categoryIds.length) {
      throw new BadRequestException(
        'No repitas una categoría: indica una sola cantidad por tipo de residuo',
      );
    }

    const address = await this.addressesService.findOneOwned(
      dto.addressId,
      user,
    );
    const categories = await this.categoriesService.findByIds(categoryIds);
    const byId = new Map(categories.map((c) => [c.id, c]));

    const id = await this.dataSource.transaction(async (m) => {
      const pickup = m.create(Pickup, {
        user: { id: user.id },
        address,
        addressLine: address.line,
        scheduledDate: dto.scheduledDate,
        timeSlot: dto.timeSlot,
        notes: dto.notes ?? null,
        status: PickupStatus.SCHEDULED,
        items: dto.items.map((i) => ({
          category: byId.get(i.categoryId),
          quantity: i.quantity,
        })),
        statusHistory: [
          {
            status: PickupStatus.SCHEDULED,
            note: 'Recolección agendada',
            changedBy: { id: user.id },
          },
        ],
      });
      const saved = await m.save(pickup);
      await this.notifyStatus(saved, user.id, m);
      return saved.id;
    });

    return this.loadOrFail(id);
  }

  async findAll(
    { status, page, limit }: PickupsQueryDto,
    user: User,
  ): Promise<Paginated<Pickup>> {
    const base = status ? { status } : {};
    let where;
    if (this.isAdmin(user)) {
      where = base;
    } else if (user.roles.includes(ValidRoles.operator)) {
      // El operador ve las que tiene asignadas (y las suyas como ciudadano).
      where = [
        { ...base, operator: { id: user.id } },
        { ...base, user: { id: user.id } },
      ];
    } else {
      where = { ...base, user: { id: user.id } };
    }

    const [data, total] = await this.pickupRepository.findAndCount({
      where,
      // user: admin y operador necesitan saber de quién es cada recolección
      relations: { operator: true, user: true },
      order: { scheduledDate: 'DESC', createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return paginate(data, total, page, limit);
  }

  /** Incluye statusHistory ordenado por fecha (pantalla de seguimiento). */
  async findOne(id: string, user: User): Promise<Pickup> {
    const pickup = await this.loadOrFail(id);
    const canSee =
      this.isAdmin(user) ||
      pickup.user.id === user.id ||
      pickup.operator?.id === user.id;
    // 404 (y no 403) para no revelar que la recolección existe.
    if (!canSee) throw new NotFoundException(`Recolección ${id} no encontrada`);
    return pickup;
  }

  async reschedule(
    id: string,
    dto: ReschedulePickupDto,
    user: User,
  ): Promise<Pickup> {
    const pickup = await this.loadOrFail(id);
    if (pickup.user.id !== user.id) {
      throw new NotFoundException(`Recolección ${id} no encontrada`);
    }
    if (pickup.status !== PickupStatus.SCHEDULED) {
      throw new BadRequestException(
        'Solo puedes reagendar una recolección que aún no ha salido',
      );
    }
    if (dto.scheduledDate) this.assertValidDate(dto.scheduledDate);

    const changes: Partial<
      Pick<Pickup, 'scheduledDate' | 'timeSlot' | 'notes'>
    > = {};
    if (dto.scheduledDate) changes.scheduledDate = dto.scheduledDate;
    if (dto.timeSlot) changes.timeSlot = dto.timeSlot;
    if (dto.notes !== undefined) changes.notes = dto.notes;
    if (Object.keys(changes).length === 0) {
      throw new BadRequestException('No enviaste ningún cambio');
    }

    await this.dataSource.transaction(async (m) => {
      await m.update(Pickup, { id }, changes);
      const updated = Object.assign(new Pickup(), pickup, changes);
      await this.notificationsService.notify(
        {
          userId: pickup.user.id,
          type: NotificationType.PICKUP_STATUS,
          title: 'Recolección reagendada',
          body: `Te visitaremos el ${updated.scheduledDate} entre ${updated.timeSlot}.`,
          data: { pickupId: id },
        },
        m,
      );
    });
    return this.loadOrFail(id);
  }

  /** El ciudadano dueño (o un admin) cancela mientras no se haya recogido. */
  async cancel(id: string, user: User): Promise<Pickup> {
    const pickup = await this.loadOrFail(id);
    if (!this.isAdmin(user) && pickup.user.id !== user.id) {
      throw new NotFoundException(`Recolección ${id} no encontrada`);
    }
    return this.changeStatus(
      pickup,
      PickupStatus.CANCELLED,
      user,
      this.isAdmin(user) && pickup.user.id !== user.id
        ? 'Cancelada por el administrador'
        : 'Cancelada por el ciudadano',
    );
  }

  async updateStatus(
    id: string,
    dto: UpdatePickupStatusDto,
    actor: User,
  ): Promise<Pickup> {
    const pickup = await this.loadOrFail(id);
    if (!this.isAdmin(actor) && pickup.operator?.id !== actor.id) {
      throw new ForbiddenException(
        'Solo el operador asignado puede actualizar esta recolección',
      );
    }
    return this.changeStatus(pickup, dto.status, actor, dto.note);
  }

  async assignOperator(id: string, dto: AssignOperatorDto): Promise<Pickup> {
    const pickup = await this.loadOrFail(id);
    if (
      pickup.status === PickupStatus.DELIVERED ||
      pickup.status === PickupStatus.CANCELLED
    ) {
      throw new BadRequestException(
        'No se puede asignar operador a una recolección finalizada',
      );
    }

    const operator = await this.usersService.findOneOrFail(dto.operatorId);
    if (!operator.roles.includes(ValidRoles.operator)) {
      throw new BadRequestException('El usuario no tiene rol operator');
    }
    if (!operator.isActive) {
      throw new BadRequestException('El operador está inactivo');
    }

    await this.dataSource.transaction(async (m) => {
      await m.update(Pickup, { id }, { operator: { id: operator.id } });
      await this.notificationsService.notify(
        {
          userId: pickup.user.id,
          type: NotificationType.PICKUP_STATUS,
          title: 'Ya tienes reciclador asignado',
          body: `${operator.fullName} hará tu recolección del ${pickup.scheduledDate}.`,
          data: { pickupId: id },
        },
        m,
      );
    });
    return this.loadOrFail(id);
  }

  /** Función pura, ya lista y testeada como ejemplo. */
  canTransition(from: PickupStatus, to: PickupStatus): boolean {
    return PICKUP_TRANSITIONS[from].includes(to);
  }

  // ---------------------------------------------------------------------------

  /**
   * Único punto donde cambia el estado: valida la transición y, en UNA
   * transacción, actualiza el pickup, deja el log, da los puntos (DELIVERED)
   * y notifica al ciudadano.
   */
  private async changeStatus(
    pickup: Pickup,
    to: PickupStatus,
    actor: User,
    note?: string,
  ): Promise<Pickup> {
    if (!this.canTransition(pickup.status, to)) {
      throw new BadRequestException(
        `No se puede pasar de ${pickup.status} a ${to}`,
      );
    }

    await this.dataSource.transaction(async (m) => {
      const changes: { status: PickupStatus; pointsAwarded?: number } = {
        status: to,
      };

      if (to === PickupStatus.DELIVERED) {
        const points = pickup.items.reduce(
          (sum, item) => sum + item.category.pointsReward,
          0,
        );
        changes.pointsAwarded = points;
        if (points > 0) {
          const names = pickup.items.map((i) => i.category.name).join(', ');
          await this.ecoPointsService.award(
            {
              userId: pickup.user.id,
              amount: points,
              type: EcoPointTransactionType.PICKUP,
              description: `Recolección a domicilio · ${names}`,
              referenceId: pickup.id,
            },
            m,
          );
        }
      }

      await m.update(Pickup, { id: pickup.id }, changes);
      await m.save(
        m.create(PickupStatusLog, {
          pickup: { id: pickup.id },
          status: to,
          note: note ?? null,
          changedBy: { id: actor.id },
        }),
      );
      await this.notifyStatus(
        Object.assign(new Pickup(), pickup, changes),
        pickup.user.id,
        m,
      );
    });

    return this.loadOrFail(pickup.id);
  }

  private notifyStatus(pickup: Pickup, userId: string, m: EntityManager) {
    const { title, body } = STATUS_MESSAGES[pickup.status](pickup);
    return this.notificationsService.notify(
      {
        userId,
        type:
          pickup.status === PickupStatus.DELIVERED
            ? NotificationType.POINTS
            : NotificationType.PICKUP_STATUS,
        title,
        body,
        data: { pickupId: pickup.id, status: pickup.status },
      },
      m,
    );
  }

  /** Carga completa (dueño, operador, items y línea de tiempo ordenada). */
  private async loadOrFail(id: string): Promise<Pickup> {
    const pickup = await this.pickupRepository.findOne({
      where: { id },
      relations: { user: true, operator: true, statusHistory: true },
      order: { statusHistory: { createdAt: 'ASC' } },
    });
    if (!pickup) throw new NotFoundException(`Recolección ${id} no encontrada`);
    return pickup;
  }

  private isAdmin(user: User) {
    return user.roles.includes(ValidRoles.admin);
  }

  /** Hoy (hora de Cali) <= fecha <= hoy + 14 días. Fechas como YYYY-MM-DD. */
  private assertValidDate(date: string) {
    const today = todayInCali();
    const max = addDays(today, MAX_DAYS_AHEAD);
    if (date < today) {
      throw new BadRequestException('La fecha no puede estar en el pasado');
    }
    if (date > max) {
      throw new BadRequestException(
        `Solo se puede agendar con máximo ${MAX_DAYS_AHEAD} días de anticipación`,
      );
    }
  }
}

/** Fecha de hoy en Cali como YYYY-MM-DD. */
export function todayInCali(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/** Suma días a una fecha YYYY-MM-DD. */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
