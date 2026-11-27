import { Injectable, NotImplementedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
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

  findMine(_user: User): Promise<Address[]> {
    throw new NotImplementedException('TODO(Joshua)');
  }

  /** Lo usa PickupsService al agendar: mantener la firma. */
  findOneOwned(_id: string, _user: User): Promise<Address> {
    throw new NotImplementedException('TODO(Joshua)');
  }

  create(_dto: CreateAddressDto, _user: User): Promise<Address> {
    throw new NotImplementedException('TODO(Joshua)');
  }

  update(_id: string, _dto: UpdateAddressDto, _user: User): Promise<Address> {
    throw new NotImplementedException('TODO(Joshua)');
  }

  setDefault(_id: string, _user: User): Promise<Address> {
    throw new NotImplementedException('TODO(Joshua)');
  }

  remove(_id: string, _user: User): Promise<void> {
    throw new NotImplementedException('TODO(Joshua)');
  }
}
