import {
  ApiProperty,
  ApiPropertyOptional,
  IntersectionType,
} from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';
import { PageOptionsDto } from '../../pagination/dto/page-options.dto';
import { IsUniqueIdentifier } from '../decorators/unique-identifier.decorator';
import AccionEnum from '../enum/accion.enum';
import EstadoEnum from '../enum/estado.enum';

export class ObtenerRequerimientosFiltrosDto {
  @ApiPropertyOptional({
    description: 'Correlativo del requerimiento',
    example: 1,
    name: 'correlativo',
    type: Number,
  })
  @IsString()
  @IsNotEmpty()
  @IsOptional()
  correlativo?: number;

  @ApiPropertyOptional({
    description: 'Título del requerimiento',
    example: 'Requerimiento de prueba',
    name: 'titulo',
    type: String,
  })
  @IsString()
  @IsNotEmpty()
  @IsOptional()
  titulo?: string;

  @ApiPropertyOptional({
    description: 'Estados del requerimiento',
    example: [EstadoEnum.PUBLICADO, EstadoEnum.BORRADOR],
    name: 'estados',
    type: String,
    enum: EstadoEnum,
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (Array.isArray(value)) {
      return value;
    }
    if (typeof value === 'string') {
      return [value];
    }
    return [];
  })
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @IsIn(Object.values(EstadoEnum), { each: true })
  estados?: string[];

  @ApiProperty({
    description: 'Fecha de inicio del rango.',
    required: true,
    type: Date,
    example: '2021-01-01T00:00:00.000Z',
  })
  @IsDateString()
  @IsNotEmpty()
  fechaInicio: Date;

  @ApiProperty({
    description: 'Fecha de fin del rango.',
    name: 'fechaFin',
    required: true,
    type: Date,
    example: '2021-01-01T00:00:00.000Z',
  })
  @IsDateString()
  @IsNotEmpty()
  fechaFin: Date;

  @ApiPropertyOptional({
    description:
      'Indica si se deben incluir estadísticas adicionales en la respuesta',
    example: true,
    type: Boolean,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => value === 'true' || value === true)
  estadisticas: boolean = false;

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
  @IsUniqueIdentifier({ message: 'El interesadoId debe ser un UUID válido' })
  @IsOptional()
  interesadoId?: string;
}

export class ObtenerRequerimientosQueryDto extends IntersectionType(
  PageOptionsDto,
  ObtenerRequerimientosFiltrosDto,
) {}
