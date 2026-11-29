import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { User } from '../users/entities/user.entity.js';
import { CreateAddressDto, UpdateAddressDto } from './dto/address.dto.js';
import { Address } from './entities/address.entity.js';

/**
 * 👤 Dueño: Joshua
 * Regla: un usuario solo ve/edita SUS direcciones (404 si es de otro).
 * Regla: solo una dirección isDefault por usuario.
 */
@Injectable()
export class AddressesService {
  constructor(
    @InjectRepository(Address)
    private readonly addressRepository: Repository<Address>,
  ) {}

  /** La predeterminada primero, luego las más recientes. */
  findMine(user: User): Promise<Address[]> {
    return this.addressRepository.find({
      where: { user: { id: user.id } },
      order: { isDefault: 'DESC', createdAt: 'DESC' },
    });
  }

  /** Lo usa PickupsService al agendar: mantener la firma. */
  async findOneOwned(id: string, user: User): Promise<Address> {
    const address = await this.addressRepository.findOne({
      where: { id, user: { id: user.id } },
    });
    // 404 (y no 403) para no revelar que la dirección existe.
    if (!address) throw new NotFoundException('La dirección no existe');
    return address;
  }

  /** La primera dirección del usuario queda como predeterminada. */
  create(dto: CreateAddressDto, user: User): Promise<Address> {
    return this.addressRepository.manager.transaction(async (m) => {
      const count = await m.count(Address, {
        where: { user: { id: user.id } },
      });
      const isDefault = dto.isDefault ?? count === 0;
      if (isDefault) await this.clearDefault(m, user.id);
      return m.save(
        m.create(Address, { ...dto, isDefault, user: { id: user.id } }),
      );
    });
  }

  async update(
    id: string,
    dto: UpdateAddressDto,
    user: User,
  ): Promise<Address> {
    const address = await this.findOneOwned(id, user);
    return this.addressRepository.manager.transaction(async (m) => {
      if (dto.isDefault && !address.isDefault) {
        await this.clearDefault(m, user.id);
      }
      Object.assign(address, dto);
      return m.save(address);
    });
  }

  async setDefault(id: string, user: User): Promise<Address> {
    const address = await this.findOneOwned(id, user);
    if (address.isDefault) return address;
    return this.addressRepository.manager.transaction(async (m) => {
      await this.clearDefault(m, user.id);
      address.isDefault = true;
      return m.save(address);
    });
  }

  /** Si borra la predeterminada, la más reciente pasa a serlo. */
  async remove(id: string, user: User): Promise<void> {
    const address = await this.findOneOwned(id, user);
    await this.addressRepository.manager.transaction(async (m) => {
      await m.remove(address);
      if (!address.isDefault) return;
      const next = await m.findOne(Address, {
        where: { user: { id: user.id } },
        order: { createdAt: 'DESC' },
      });
      if (next) await m.update(Address, { id: next.id }, { isDefault: true });
    });
  }

  private clearDefault(m: EntityManager, userId: string) {
    return m.update(
      Address,
      { user: { id: userId }, isDefault: true },
      { isDefault: false },
    );
  }
}
