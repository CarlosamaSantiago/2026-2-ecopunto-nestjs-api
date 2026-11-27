import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto.js';
import { ValidRoles } from '../enums/valid-roles.enum.js';

export class UsersQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: ValidRoles })
  @IsOptional()
  @IsEnum(ValidRoles)
  role?: ValidRoles;

  @ApiPropertyOptional({ description: 'Busca por nombre o correo' })
  @IsOptional()
  @IsString()
  search?: string;
}

/** El admin asigna roles (mecanismo de administración que pide el taller). */
export class UpdateUserRolesDto {
  @ApiProperty({ enum: ValidRoles, isArray: true, example: ['operator'] })
  @IsArray()
  @ArrayNotEmpty()
  @IsEnum(ValidRoles, { each: true })
  roles: ValidRoles[];
}

export class UpdateUserStatusDto {
  @ApiProperty()
  @IsBoolean()
  isActive: boolean;
}

/** Lo que el propio usuario puede editar de su perfil. */
export class UpdateProfileDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(80)
  fullName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  phone?: string;
}
