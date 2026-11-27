import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Min,
  MinLength,
} from 'class-validator';

export class CreateWasteCategoryDto {
  @ApiProperty({ example: 'aceite', description: 'minúsculas, sin espacios' })
  @Matches(/^[a-z0-9-]+$/)
  slug: string;

  @ApiProperty({ example: 'Aceite de cocina usado' })
  @IsString()
  @MinLength(3)
  name: string;

  @ApiProperty({ example: 'En botella plástica bien cerrada' })
  @IsString()
  description: string;

  @ApiProperty()
  @IsString()
  deliveryInstructions: string;

  @ApiProperty({ example: 'droplet' })
  @IsString()
  icon: string;

  @ApiPropertyOptional({ example: 50 })
  @IsOptional()
  @IsInt()
  @Min(0)
  pointsReward?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateWasteCategoryDto extends PartialType(
  CreateWasteCategoryDto,
) {}
