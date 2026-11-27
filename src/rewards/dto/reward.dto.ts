import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsPositive,
  IsString,
  Min,
  MinLength,
} from 'class-validator';

export class CreateRewardDto {
  @ApiProperty({ example: 'Café gratis aliado' })
  @IsString()
  @MinLength(3)
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: 800 })
  @IsInt()
  @IsPositive()
  cost: number;

  @ApiPropertyOptional({ example: 'Café aliado' })
  @IsOptional()
  @IsString()
  partner?: string;

  @ApiPropertyOptional({ example: 'coffee' })
  @IsOptional()
  @IsString()
  icon?: string;

  @ApiPropertyOptional({ example: 50, description: 'vacío = ilimitado' })
  @IsOptional()
  @IsInt()
  @Min(0)
  stock?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateRewardDto extends PartialType(CreateRewardDto) {}
