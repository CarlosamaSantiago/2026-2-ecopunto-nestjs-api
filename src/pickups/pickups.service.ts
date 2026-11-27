import { Injectable, NotImplementedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AddressesService } from '../addresses/addresses.service.js';
import { Paginated } from '../common/interfaces/paginated.interface.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { EcoPointsService } from '../rewards/eco-points.service.js';
import { User } from '../users/entities/user.entity.js';
import { UsersService } from '../users/users.service.js';
import { WasteCategoriesService } from '../waste-categories/waste-categories.service.js';
import {
  AssignOperatorDto,
  CreatePickupDto,
  PickupsQueryDto,
  ReschedulePickupDto,
  UpdatePickupStatusDto,
} from './dto/pickup.dto.js';
import { Pickup } from './entities/pickup.entity.js';
import { PICKUP_TRANSITIONS, PickupStatus } from './enums/pickup.enums.js';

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
    private readonly addressesService: AddressesService,
    private readonly categoriesService: WasteCategoriesService,
    private readonly usersService: UsersService,
    private readonly ecoPointsService: EcoPointsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  create(_dto: CreatePickupDto, _user: User): Promise<Pickup> {
    throw new NotImplementedException('TODO(María José)');
  }

  findAll(_query: PickupsQueryDto, _user: User): Promise<Paginated<Pickup>> {
    throw new NotImplementedException('TODO(María José)');
  }

  /** Incluye statusHistory ordenado por fecha (pantalla de seguimiento). */
  findOne(_id: string, _user: User): Promise<Pickup> {
    throw new NotImplementedException('TODO(María José)');
  }

  reschedule(
    _id: string,
    _dto: ReschedulePickupDto,
    _user: User,
  ): Promise<Pickup> {
    throw new NotImplementedException('TODO(María José)');
  }

  cancel(_id: string, _user: User): Promise<Pickup> {
    throw new NotImplementedException('TODO(María José)');
  }

  updateStatus(
    _id: string,
    _dto: UpdatePickupStatusDto,
    _actor: User,
  ): Promise<Pickup> {
    throw new NotImplementedException('TODO(María José)');
  }

  assignOperator(_id: string, _dto: AssignOperatorDto): Promise<Pickup> {
    throw new NotImplementedException('TODO(María José)');
  }

  /** Función pura, ya lista y testeada como ejemplo. */
  canTransition(from: PickupStatus, to: PickupStatus): boolean {
    return PICKUP_TRANSITIONS[from].includes(to);
  }
}
