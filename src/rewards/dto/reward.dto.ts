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

// ---------- Respuestas (solo documentación Swagger) ----------

export class EcoLevelDto {
  @ApiProperty({ example: 'Guardián verde' }) name: string;
  @ApiPropertyOptional({ example: 'Héroe del planeta', nullable: true })
  next: string | null;
  @ApiProperty({ example: 250 }) pointsToNext: number;
}

export class EcoImpactDto {
  @ApiProperty({ example: 20, description: 'Pilas recicladas' })
  batteries: number;
  @ApiProperty({ example: 3, description: 'Litros de aceite' })
  oilLiters: number;
  @ApiProperty({ example: 2, description: 'Aparatos electrónicos' })
  electronics: number;
  @ApiProperty({ example: 120000, description: 'oilLiters × 40.000' })
  waterProtectedLiters: number;
}

export class EcoStatsDto {
  @ApiProperty({ example: 1, description: 'Recolecciones entregadas' })
  pickups: number;
  @ApiProperty({ example: 2, description: 'Puntos distintos visitados' })
  pointsVisited: number;
  @ApiProperty({ example: 1, description: 'Cupones canjeados' })
  coupons: number;
}

/** GET /rewards/me — pantalla "Mis recompensas". */
export class RewardsSummaryDto {
  @ApiProperty({ example: 1250 }) ecoPoints: number;
  @ApiProperty({ type: EcoLevelDto }) level: EcoLevelDto;
  @ApiProperty({ type: EcoImpactDto }) impact: EcoImpactDto;
  @ApiProperty({ type: EcoStatsDto }) stats: EcoStatsDto;
}
