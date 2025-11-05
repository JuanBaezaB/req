import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { AdjuntoDto } from '../../adjuntos/dto/adjunto.dto';
import { CeldaDto } from '../../celdas/dto/celda.dto';
import { DestinatarioDto } from '../../destinatarios/dto/destinatario.dto';
import { FormularioDto } from '../../formularios/dto/formulario.dto';
import { PlazoDto } from '../../plazos/dto/plazo.dto';
import EstadoEnum from '../enum/estado.enum';
import RespuestaEnum from '../enum/respuesta.enum';
import TipoRequerimientoEnum from '../enum/tipo-requerimiento.enum';

export class RequerimientoDto {
  @ApiPropertyOptional({
    description: 'ID del requerimiento',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsString()
  @IsOptional()
  @Expose()
  id?: string;

  @ApiPropertyOptional({
    description: 'Correlativo del requerimiento',
    example: 1,
  })
  @IsNumber()
  @IsOptional()
  @Expose()
  correlativo?: number;

  @ApiProperty({
    description: 'Título del requerimiento',
    example: 'Requerimiento de prueba',
  })
  @IsString()
  @MaxLength(100)
  @Expose()
  titulo: string;

  @ApiPropertyOptional({
    description: 'Referencia del requerimiento',
    example: 'Referencia de prueba',
  })
  @IsString()
  @MaxLength(255)
  @IsOptional()
  @Expose()
  referencia?: string;

  @ApiPropertyOptional({
    description: 'Solicitud del requerimiento',
    example: 'Solicitud de prueba',
  })
  @IsString()
  @MaxLength(4000)
  @IsOptional()
  @Expose()
  solicitud?: string;

  @ApiPropertyOptional({
    description: 'Sub norma del requerimiento',
    example: 'Sub norma de prueba',
  })
  @IsString()
  @MaxLength(255)
  @IsOptional()
  @Expose()
  subNorma?: string;

  @ApiPropertyOptional({
    description: 'Norma del requerimiento',
    example: 'Norma de prueba',
  })
  @IsString()
  @MaxLength(255)
  @IsOptional()
  @Expose()
  norma?: string;

  @ApiPropertyOptional({
    description: 'Fecha de publicación del requerimiento',
    example: '2021-01-01T00:00:00.000Z',
  })
  @IsDateString()
  @IsOptional()
  @Expose()
  publicacion?: Date;

  @ApiPropertyOptional({
    description: 'Notificaciones del requerimiento',
    example: 1,
  })
  @Type(() => Number)
  @IsNumber()
  @IsOptional()
  @Expose()
  notificaciones?: number;

  @ApiPropertyOptional({
    description: 'Fecha de vencimiento del requerimiento',
    example: '2021-01-01T00:00:00.000Z',
  })
  @IsDateString()
  @IsOptional()
  @Expose()
  vencimiento?: Date;

  @ApiPropertyOptional({
    description: 'Versión del plazo más reciente',
    example: 1,
  })
  @IsNumber()
  @IsOptional()
  @Expose()
  version?: number;

  @ApiPropertyOptional({
    description: 'Estado del requerimiento',
    enum: EstadoEnum,
    example: EstadoEnum.BORRADOR,
  })
  @IsEnum(EstadoEnum)
  @IsOptional()
  @Expose()
  estado?: EstadoEnum;

  @ApiPropertyOptional({
    description: 'Estado del requerimiento',
    enum: TipoRequerimientoEnum,
    example: TipoRequerimientoEnum.CON_ARCHIVOS_ADJUNTOS,
  })
  @IsEnum(TipoRequerimientoEnum)
  @IsOptional()
  @Expose()
  tipo?: TipoRequerimientoEnum;

  @ApiPropertyOptional({
    type: () => AdjuntoDto,
    description: 'Adjunto solicitud',
  })
  @ValidateNested()
  @Type(() => AdjuntoDto)
  @IsObject()
  @IsOptional()
  @Expose()
  adjuntoSolicitud?: AdjuntoDto;

  @ApiPropertyOptional({
    type: AdjuntoDto,
    isArray: true,
    description: 'Adjuntos del requerimiento',
  })
  @ValidateNested({ each: true })
  @Type(() => AdjuntoDto)
  @IsOptional()
  @Expose()
  adjuntos?: AdjuntoDto[];

  @ApiPropertyOptional({
    description: 'Celdas del requerimiento',
    type: () => CeldaDto,
    isArray: true,
  })
  @ValidateNested({ each: true })
  @Type(() => CeldaDto)
  @IsOptional()
  @Expose()
  celdas?: CeldaDto[];

  @ApiPropertyOptional({
    type: () => FormularioDto,
    description: 'Formulario del requerimiento',
  })
  @ValidateNested()
  @Type(() => FormularioDto)
  @IsObject()
  @IsOptional()
  @Expose()
  formulario?: FormularioDto;

  @ApiPropertyOptional({
    description: 'Plazos del requerimiento',
    type: () => PlazoDto,
    isArray: true,
  })
  @ValidateNested({ each: true })
  @Type(() => PlazoDto)
  @IsOptional()
  @Expose()
  plazos?: PlazoDto[];

  @ApiPropertyOptional({
    description: 'Destinatarios del requerimiento',
    type: () => DestinatarioDto,
    isArray: true,
  })
  @ValidateNested({ each: true })
  @Type(() => DestinatarioDto)
  @IsOptional()
  @Expose()
  destinatarios?: DestinatarioDto[];

  @ApiPropertyOptional({
    description: 'Cantidad de intesados que han respondido',
    example: 1,
  })
  @IsNumber()
  @IsOptional()
  @Expose()
  respondidos?: number;

  @ApiPropertyOptional({
    description: 'Cantidad de intesados pendientes de responder',
    example: 1,
  })
  @IsNumber()
  @IsOptional()
  @Expose()
  pendientes?: number;

  @ApiPropertyOptional({
    description: 'Cantidad total intentados a responder',
    example: 1,
  })
  @IsNumber()
  @IsOptional()
  @Expose()
  total?: number;

  @ApiPropertyOptional({
    description: 'Indica si el requerimiento ha sido responido',
    example: RespuestaEnum.SI,
  })
  @IsEnum(RespuestaEnum)
  @IsOptional()
  @Expose()
  respuesta?: RespuestaEnum;
}
