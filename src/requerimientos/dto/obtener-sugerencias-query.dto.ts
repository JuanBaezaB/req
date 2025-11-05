import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
} from 'class-validator';
import AccionEnum from '../enum/accion.enum';
import CampoEnum from '../enum/campo.enum';

export class ObtenerSugerenciasQueryDto {
  @ApiProperty({
    description: 'Campo a buscar',
    example: CampoEnum.CORRELATIVO,
    enum: CampoEnum,
    required: true,
    type: String,
  })
  @IsEnum(CampoEnum)
  campo: string;

  @ApiProperty({
    description: 'Valor a buscar',
    example: 'valor',
    name: 'valor',
    required: true,
    type: String,
  })
  @IsString()
  @MinLength(3)
  @IsNotEmpty()
  valor: string;

  @ApiPropertyOptional({
    description: 'Cantidad de elementos',
    type: Number,
    example: 1,
    name: 'limite',
    required: false,
    default: 10,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @IsOptional()
  limite: number = 10;

  @ApiProperty({
    description: 'Fecha de inicio del rango.',
    name: 'fechaInicio',
    required: true,
    type: Date,
    example: '2021-01-01',
  })
  @IsDateString()
  @IsNotEmpty()
  fechaInicio: Date;

  @ApiProperty({
    description: 'Fecha de fin del rango.',
    name: 'fechaFin',
    required: true,
    type: Date,
    example: '2021-01-01',
  })
  @IsDateString()
  @IsNotEmpty()
  fechaFin: Date;

  @ApiPropertyOptional({
    description:
      'Indica si las sugerencias deben ser para la vista de administrar requerimientos o para visualizar requerimientos',
    example: AccionEnum.ADMINISTADOR,
    enum: AccionEnum,
  })
  @IsEnum(AccionEnum)
  @IsNotEmpty()
  @IsOptional()
  accion: AccionEnum = AccionEnum.ADMINISTADOR;

  @ApiPropertyOptional({
    description: 'ID del interesado',
    example: '123e4567-e89b-12d3-a456-426614174000',
    name: 'interesadoId',
    type: String,
  })
  @IsString()
  @IsOptional()
  interesadoId?: string;
}
