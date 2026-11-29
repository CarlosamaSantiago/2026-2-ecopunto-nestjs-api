import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import { In, Repository } from 'typeorm';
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
    return this.categoryRepository.find({
      where: { isActive: true },
      order: { name: 'ASC' },
    });
  }

  /** Busca por slug ('pilas') o por uuid. 404 si no existe. */
  async findOne(term: string): Promise<WasteCategory> {
    const category = await this.categoryRepository.findOneBy(
      isUUID(term) ? { id: term } : { slug: term.toLowerCase() },
    );
    if (!category) {
      throw new NotFoundException(`La categoría "${term}" no existe`);
    }
    return category;
  }

  /** Lo usan pickups y drop-offs para validar ids. 400 si alguno no existe. */
  async findByIds(ids: string[]): Promise<WasteCategory[]> {
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length === 0) return [];
    const categories = await this.categoryRepository.findBy({
      id: In(uniqueIds),
      isActive: true,
    });
    if (categories.length !== uniqueIds.length) {
      const found = new Set(categories.map((c) => c.id));
      const missing = uniqueIds.filter((id) => !found.has(id));
      throw new BadRequestException(
        `Categorías inexistentes o inactivas: ${missing.join(', ')}`,
      );
    }
    return categories;
  }

  async create(dto: CreateWasteCategoryDto): Promise<WasteCategory> {
    await this.assertSlugFree(dto.slug);
    return this.categoryRepository.save(this.categoryRepository.create(dto));
  }

  async update(
    id: string,
    dto: UpdateWasteCategoryDto,
  ): Promise<WasteCategory> {
    const category = await this.findOne(id);
    if (dto.slug && dto.slug !== category.slug) {
      await this.assertSlugFree(dto.slug);
    }
    Object.assign(category, dto);
    return this.categoryRepository.save(category);
  }

  /** Soft delete: isActive = false (hay pickups que la referencian). */
  async remove(id: string): Promise<void> {
    const category = await this.findOne(id);
    category.isActive = false;
    await this.categoryRepository.save(category);
  }

  private async assertSlugFree(slug: string) {
    if (await this.categoryRepository.existsBy({ slug })) {
      throw new ConflictException(`Ya existe una categoría con slug "${slug}"`);
    }
  }
}
