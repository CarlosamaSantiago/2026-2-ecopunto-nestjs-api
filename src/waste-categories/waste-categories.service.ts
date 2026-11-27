import { Injectable, NotImplementedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  CreateWasteCategoryDto,
  UpdateWasteCategoryDto,
} from './dto/waste-category.dto.js';
import { WasteCategory } from './entities/waste-category.entity.js';

/** 👤 Dueño: Joshua */
@Injectable()
export class WasteCategoriesService {
  constructor(
    @InjectRepository(WasteCategory)
    private readonly categoryRepository: Repository<WasteCategory>,
  ) {}

  /** Público. Solo activas, ordenadas por nombre. */
  findAll(): Promise<WasteCategory[]> {
    throw new NotImplementedException('TODO(Joshua)');
  }

  /** Busca por slug ('pilas') o por uuid. 404 si no existe. */
  findOne(_term: string): Promise<WasteCategory> {
    throw new NotImplementedException('TODO(Joshua)');
  }

  /** Lo usan pickups y drop-offs para validar ids. 400 si alguno no existe. */
  findByIds(_ids: string[]): Promise<WasteCategory[]> {
    throw new NotImplementedException('TODO(Joshua)');
  }

  create(_dto: CreateWasteCategoryDto): Promise<WasteCategory> {
    throw new NotImplementedException('TODO(Joshua)');
  }

  update(_id: string, _dto: UpdateWasteCategoryDto): Promise<WasteCategory> {
    throw new NotImplementedException('TODO(Joshua)');
  }

  /** Soft delete: isActive = false (hay pickups que la referencian). */
  remove(_id: string): Promise<void> {
    throw new NotImplementedException('TODO(Joshua)');
  }
}
