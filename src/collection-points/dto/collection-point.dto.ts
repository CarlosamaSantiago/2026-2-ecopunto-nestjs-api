import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Matches,
  Max,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto.js';

export class OpeningHourDto {
  @ApiProperty({ example: 1, description: '0 = domingo ... 6 = sábado' })
  @IsInt()
  @Min(0)
  @Max(6)
  day: number;

  @ApiProperty({ example: '07:00' })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  opens: string;

  @ApiProperty({ example: '18:00' })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  closes: string;
}

export class CreateCollectionPointDto {
  @ApiProperty({ example: 'EcoAcopio San Fernando' })
  @IsString()
  @MinLength(3)
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: 'Cl. 5 # 38-12' })
  @IsString()
  address: string;

  @ApiProperty({ example: 'San Fernando' })
  @IsString()
  neighborhood: string;

  @ApiPropertyOptional({ example: 'Cali' })
  @IsOptional()
  @IsString()
  city?: string;

  @ApiProperty({ example: 3.4372 })
  @IsLatitude()
  latitude: number;

  @ApiProperty({ example: -76.5441 })
  @IsLongitude()
  longitude: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiProperty({ type: [OpeningHourDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OpeningHourDto)
  openingHours: OpeningHourDto[];

  @ApiProperty({ type: [String], description: 'ids de waste-categories' })
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID('all', { each: true })
  categoryIds: string[];

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'usuario con rol operator',
  })
  @IsOptional()
  @IsUUID()
  operatorId?: string;
}

export class UpdateCollectionPointDto extends PartialType(
  CreateCollectionPointDto,
) {}

export class VerifyCollectionPointDto {
  @ApiProperty()
  @IsBoolean()
  isVerified: boolean;
}

/** GET /collection-points?category=pilas&search=unicentro&verified=true */
export class CollectionPointsQueryDto extends PaginationDto {
  @ApiPropertyOptional({ example: 'pilas', description: 'slug de categoría' })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({ description: 'Busca en nombre, barrio y dirección' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  verified?: boolean;
}

/** GET /collection-points/nearby?lat=3.45&lng=-76.53&category=aceite */
export class NearbyPointsQueryDto {
  @ApiProperty({ example: 3.4516 })
  @Type(() => Number)
  @IsLatitude()
  lat: number;

  @ApiProperty({ example: -76.532 })
  @Type(() => Number)
  @IsLongitude()
  lng: number;

  @ApiPropertyOptional({ example: 'aceite' })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({ example: 5, default: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsPositive()
  @Max(50)
  radiusKm: number = 5;

  @ApiPropertyOptional({ example: 10, default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit: number = 10;
}

/** El operador registra que un ciudadano entregó residuos en su punto. */
export class CreateDropOffDto {
  @ApiProperty({
    example: 'camila@ecopunto.co',
    description: 'correo del ciudadano',
  })
  @IsString()
  userEmail: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  categoryId: string;

  @ApiProperty({ example: 3, description: 'unidades / litros / aparatos' })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  quantity: number;
}
