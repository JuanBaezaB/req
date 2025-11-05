import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
} from 'class-validator';
import { TablaEnum } from '../enum/tabla.enum';

export class AuditoriaDto {
  @ApiPropertyOptional({
    description:
      'Identificador único (UUID) del registro. Opcional al crear (se genera automáticamente).',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsString()
  id?: string;

  @ApiProperty({
    description:
      'Tipo de entidad padre (por ejemplo: respuestas, requerimientos).',
    example: TablaEnum.REQUERIMIENTO,
    enum: TablaEnum,
  })
  @IsEnum(TablaEnum)
  parentType: string;

  @ApiProperty({
    description: 'ID del registro padre (UUID).',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsString()
  parentId: string;

  @ApiProperty({
    description: 'Correo electrónico asociado al evento.',
    example: 'usuario@ejemplo.com',
    format: 'email',
  })
  @IsEmail()
  email: string;

  @ApiPropertyOptional({
    description: 'Fecha de vencimiento del requerimiento',
    example: '2021-01-01T00:00:00.000Z',
  })
  @IsDateString()
  @IsOptional()
  createdAt?: Date;

  @ApiPropertyOptional({
    description: 'Datos enviados',
    example: 'Datos enviados',
  })
  @IsString()
  datosEnviados?: string;

  @ApiPropertyOptional({
    description: 'Datos recibidos',
    example: 'Datos recibidos',
  })
  @IsString()
  datosRecibidos?: string;
}
