import { ApiProperty } from '@nestjs/swagger';

/** Solo documentación Swagger. */
export class UnreadCountDto {
  @ApiProperty({ example: 2 }) unread: number;
}

export class UpdatedCountDto {
  @ApiProperty({ example: 2, description: 'Notificaciones marcadas' })
  updated: number;
}
