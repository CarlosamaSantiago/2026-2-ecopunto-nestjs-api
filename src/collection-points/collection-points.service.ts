import { Injectable, NotImplementedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Paginated } from '../common/interfaces/paginated.interface.js';
import { User } from '../users/entities/user.entity.js';
import { EcoPointsService } from '../rewards/eco-points.service.js';
import {
  CollectionPointsQueryDto,
  CreateCollectionPointDto,
  CreateDropOffDto,
  NearbyPointsQueryDto,
  UpdateCollectionPointDto,
  VerifyCollectionPointDto,
} from './dto/collection-point.dto.js';
import { CollectionPoint } from './entities/collection-point.entity.js';
import { DropOff } from './entities/drop-off.entity.js';

/** Punto + datos calculados que necesita la pantalla de inicio. */
export type CollectionPointWithDistance = CollectionPoint & {
  distanceKm: number;
  isOpenNow: boolean;
};

/** 👤 Dueño: Joshua */
@Injectable()
export class CollectionPointsService {
  constructor(
    @InjectRepository(CollectionPoint)
    private readonly pointRepository: Repository<CollectionPoint>,
    @InjectRepository(DropOff)
    private readonly dropOffRepository: Repository<DropOff>,
    private readonly ecoPointsService: EcoPointsService,
  ) {}

  /** Público. Paginado, filtros por categoría (slug), búsqueda y verificado. */
  findAll(
    _query: CollectionPointsQueryDto,
  ): Promise<Paginated<CollectionPoint>> {
    throw new NotImplementedException('TODO(Joshua)');
  }

  /**
   * ⭐ El "recomendador": puntos activos dentro de radiusKm, que reciben la
   * categoría pedida, ordenados por: verificados primero y luego distancia.
   * Usa haversineSql() de common/utils/geo.util.ts.
   */
  findNearby(
    _query: NearbyPointsQueryDto,
  ): Promise<CollectionPointWithDistance[]> {
    throw new NotImplementedException('TODO(Joshua)');
  }

  findOne(_id: string): Promise<CollectionPoint> {
    throw new NotImplementedException('TODO(Joshua)');
  }

  create(_dto: CreateCollectionPointDto): Promise<CollectionPoint> {
    throw new NotImplementedException('TODO(Joshua)');
  }

  /** admin: cualquiera. operator: solo si es el operador del punto (si no, 403). */
  update(
    _id: string,
    _dto: UpdateCollectionPointDto,
    _actor: User,
  ): Promise<CollectionPoint> {
    throw new NotImplementedException('TODO(Joshua)');
  }

  /** Sello "Operador verificado". Solo admin. */
  setVerified(
    _id: string,
    _dto: VerifyCollectionPointDto,
  ): Promise<CollectionPoint> {
    throw new NotImplementedException('TODO(Joshua)');
  }

  /** Soft delete (isActive = false). */
  remove(_id: string): Promise<void> {
    throw new NotImplementedException('TODO(Joshua)');
  }

  /**
   * Registra una entrega en el punto y da EcoPuntos al ciudadano:
   *   ecoPointsService.award(user, category.pointsReward, DROP_OFF, ...)
   */
  registerDropOff(
    _pointId: string,
    _dto: CreateDropOffDto,
    _actor: User,
  ): Promise<DropOff> {
    throw new NotImplementedException('TODO(Joshua)');
  }

  /** Utilidad pura (fácil de testear): ¿está abierto ahora según openingHours? */
  isOpenAt(
    _point: Pick<CollectionPoint, 'openingHours'>,
    _date: Date,
  ): boolean {
    throw new NotImplementedException('TODO(Joshua)');
  }
}
