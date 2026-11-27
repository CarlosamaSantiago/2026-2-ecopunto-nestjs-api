import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'Camila Rodríguez' })
  @IsString()
  @MinLength(3)
  @MaxLength(80)
  fullName: string;

  @ApiProperty({ example: 'camila@ecopunto.co' })
  @IsEmail()
  email: string;

  @ApiProperty({
    example: 'Abc12345',
    description:
      'Mínimo 8 caracteres, una mayúscula, una minúscula y un número',
  })
  @IsString()
  @MinLength(8)
  @MaxLength(50)
  @Matches(/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
    message:
      'La contraseña debe tener al menos una mayúscula, una minúscula y un número',
  })
  password: string;

  @ApiPropertyOptional({ example: '+57 300 000 0000' })
  @IsOptional()
  @IsString()
  phone?: string;
}
