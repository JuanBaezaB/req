import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';
import { IsUniqueIdentifier } from '../../requerimientos/decorators/unique-identifier.decorator';

export class ToDoDto {
  @ApiPropertyOptional({
    type: String,
    description: 'Identificador unico del objeto',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsString()
  @IsNotEmpty()
  @IsOptional()
  @IsUniqueIdentifier({ message: 'El id debe ser un UUID válido' })
  @Expose()
  id?: string;

  @ApiProperty({
    type: String,
    description: 'Título del to do',
    example: 'Hacer el diseño de la aplicación',
  })
  @IsString()
  @IsNotEmpty()
  @Expose()
  titulo: string;

  @ApiProperty({
    type: String,
    description: 'Descripción del to do',
  })
  @IsString()
  @IsNotEmpty()
  @Expose()
  descripcion: string;

  @ApiProperty({
    type: String,
  })
  @IsString()
  @IsNotEmpty()
  @Expose()
  metadata: string;

  @ApiProperty({
    example: '2025-02-02T03:02:00.000Z',
    description: 'Fecha en formato ISO 8601',
  })
  @IsDateString()
  @IsNotEmpty()
  @Expose()
  fecha: Date;

  @ApiProperty({
    type: String,
    description: 'https://example.com',
  })
  @IsString()
  @IsNotEmpty()
  @Expose()
  url: string;

  @ApiPropertyOptional({
    type: String,
    description: 'ID del interesado',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsString()
  @IsNotEmpty()
  @IsOptional()
  @Expose()
  interesadoId?: string;
}
