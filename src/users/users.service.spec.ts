import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { PaginationDto } from '../common/dto/pagination.dto.js';
import { UsersQueryDto } from './dto/users.dto.js';
import { User } from './entities/user.entity.js';
import { ValidRoles } from './enums/valid-roles.enum.js';
import { UsersService } from './users.service.js';

const user = (o: Partial<User> = {}) =>
  ({
    id: 'u2',
    email: 'camila@ecopunto.co',
    roles: [ValidRoles.citizen],
    isActive: true,
    ...o,
  }) as User;
const admin = user({ id: 'admin', roles: [ValidRoles.admin] });

/** Query builder falso: registra los where y devuelve [data, total]. */
const makeQb = () => {
  const qb = {
    orderBy: vi.fn(() => qb),
    addOrderBy: vi.fn(() => qb),
    skip: vi.fn(() => qb),
    take: vi.fn(() => qb),
    andWhere: vi.fn(() => qb),
    getManyAndCount: vi.fn(async () => [[user()], 21]),
  };
  return qb;
};

const query = (o: Partial<UsersQueryDto>) =>
  Object.assign(new UsersQueryDto(), o);

describe('UsersService', () => {
  let service: UsersService;
  let qb: ReturnType<typeof makeQb>;
  const repo = {
    createQueryBuilder: vi.fn(),
    findOneBy: vi.fn(),
    update: vi.fn(),
    save: vi.fn(),
    increment: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    qb = makeQb();
    repo.createQueryBuilder.mockReturnValue(qb);
    repo.findOneBy.mockImplementation(async ({ id }: { id: string }) =>
      user({ id }),
    );
    const moduleRef = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: repo },
      ],
    }).compile();
    service = moduleRef.get(UsersService);
  });

  describe('findAll', () => {
    it('pagina y arma el meta', async () => {
      const res = await service.findAll(query({ page: 3, limit: 5 }));
      expect(qb.skip).toHaveBeenCalledWith(10);
      expect(qb.take).toHaveBeenCalledWith(5);
      expect(res.meta).toEqual({ total: 21, page: 3, limit: 5, totalPages: 5 });
      expect(qb.andWhere).not.toHaveBeenCalled();
    });

    it('filtra por rol y busca por nombre/correo', async () => {
      await service.findAll(
        query({ role: ValidRoles.operator, search: '  vale ' }),
      );
      expect(qb.andWhere).toHaveBeenCalledWith(':role = ANY(user.roles)', {
        role: 'operator',
      });
      expect(qb.andWhere).toHaveBeenCalledWith(
        expect.stringContaining('ILIKE'),
        {
          search: '%vale%',
        },
      );
    });

    it('PaginationDto tiene valores por defecto', () => {
      expect(new PaginationDto().skip).toBe(0);
    });
  });

  it('findOneOrFail -> 404 si no existe', async () => {
    repo.findOneBy.mockResolvedValueOnce(null);
    await expect(service.findOneOrFail('x')).rejects.toThrow(NotFoundException);
  });

  describe('updateProfile', () => {
    it('limpia espacios y teléfono vacío queda null', async () => {
      await service.updateProfile(user(), {
        fullName: '  Camila R. ',
        phone: ' ',
      });
      expect(repo.update).toHaveBeenCalledWith(
        { id: 'u2' },
        { fullName: 'Camila R.', phone: null },
      );
    });

    it('sin cambios no toca la BD', async () => {
      await service.updateProfile(user(), {});
      expect(repo.update).not.toHaveBeenCalled();
    });
  });

  describe('updateRoles', () => {
    it('asigna roles sin duplicados y cierra las sesiones del usuario', async () => {
      await service.updateRoles(
        'u2',
        {
          roles: [ValidRoles.operator, ValidRoles.operator, ValidRoles.citizen],
        },
        admin,
      );
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          roles: [ValidRoles.operator, ValidRoles.citizen],
        }),
      );
      expect(repo.increment).toHaveBeenCalledWith(
        { id: 'u2' },
        'tokenVersion',
        1,
      );
    });

    it('un admin no puede quitarse su propio rol admin', async () => {
      await expect(
        service.updateRoles('admin', { roles: [ValidRoles.citizen] }, admin),
      ).rejects.toThrow(BadRequestException);
    });

    it('si se agrega roles a sí mismo no se cierra su sesión', async () => {
      await service.updateRoles(
        'admin',
        { roles: [ValidRoles.admin, ValidRoles.operator] },
        admin,
      );
      expect(repo.increment).not.toHaveBeenCalled();
    });
  });

  describe('updateStatus', () => {
    it('desactivar cierra sesiones', async () => {
      await service.updateStatus('u2', { isActive: false }, admin);
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ isActive: false }),
      );
      expect(repo.increment).toHaveBeenCalled();
    });

    it('activar no cierra sesiones', async () => {
      await service.updateStatus('u2', { isActive: true }, admin);
      expect(repo.increment).not.toHaveBeenCalled();
    });

    it('no puede desactivarse a sí mismo', async () => {
      await expect(
        service.updateStatus('admin', { isActive: false }, admin),
      ).rejects.toThrow('No puedes desactivar tu propia cuenta');
    });
  });
});
