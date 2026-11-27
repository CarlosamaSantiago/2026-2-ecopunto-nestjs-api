import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto.js';
import {
  PickupQuantity,
  PickupStatus,
  TimeSlot,
} from '../enums/pickup.enums.js';

export class PickupItemDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  categoryId: string;

  @ApiProperty({ enum: PickupQuantity })
  @IsEnum(PickupQuantity)
  quantity: PickupQuantity;
}

/** Pasos 1 y 2 de "Agendar recolección" en un solo request. */
export class CreatePickupDto {
  @ApiProperty({ type: [PickupItemDto] })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => PickupItemDto)
  items: PickupItemDto[];

  @ApiProperty({
    example: '2026-12-01',
    description: 'Hoy o futuro, máx. 14 días',
  })
  @IsDateString({ strict: true })
  scheduledDate: string;

  @ApiProperty({ enum: TimeSlot })
  @IsEnum(TimeSlot)
  timeSlot: TimeSlot;

  @ApiProperty({ format: 'uuid', description: 'Una de MIS direcciones' })
  @IsUUID()
  addressId: string;

  @ApiPropertyOptional({ example: 'Dejar en portería, preguntar por Camila' })
  @IsOptional()
  @IsString()
  @MaxLength(250)
  notes?: string;
}

/** Reagendar (solo mientras está SCHEDULED). */
export class ReschedulePickupDto {
  @ApiPropertyOptional({ example: '2026-12-02' })
  @IsOptional()
  @IsDateString({ strict: true })
  scheduledDate?: string;

  @ApiPropertyOptional({ enum: TimeSlot })
  @IsOptional()
  @IsEnum(TimeSlot)
  timeSlot?: TimeSlot;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(250)
  notes?: string;
}

export class UpdatePickupStatusDto {
  @ApiProperty({ enum: PickupStatus })
  @IsEnum(PickupStatus)
  status: PickupStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  note?: string;
}

export class AssignOperatorDto {
  @ApiProperty({ format: 'uuid', description: 'usuario con rol operator' })
  @IsUUID()
  operatorId: string;
}

export class PickupsQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: PickupStatus })
  @IsOptional()
  @IsEnum(PickupStatus)
  status?: PickupStatus;
}
