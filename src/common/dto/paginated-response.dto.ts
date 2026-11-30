import { Type } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';

/** Documenta en Swagger el `meta` de Paginated<T>. */
export class PaginationMetaDto {
  @ApiProperty({ example: 25 }) total: number;
  @ApiProperty({ example: 1 }) page: number;
  @ApiProperty({ example: 10 }) limit: number;
  @ApiProperty({ example: 3 }) totalPages: number;
}

/**
 * Solo para Swagger: arma la clase `{ data: T[], meta }` de una lista paginada.
 *   @ApiOkResponse({ type: PaginatedResponseDto(Pickup) })
 */
export function PaginatedResponseDto<T>(model: Type<T>) {
  class PaginatedResponse {
    @ApiProperty({ type: () => [model] })
    data: T[];

    @ApiProperty({ type: PaginationMetaDto })
    meta: PaginationMetaDto;
  }
  Object.defineProperty(PaginatedResponse, 'name', {
    value: `Paginated${model.name}`,
  });
  return PaginatedResponse;
}
