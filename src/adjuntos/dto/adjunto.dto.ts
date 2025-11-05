import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Exclude, Expose, Type } from 'class-transformer';
import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { RequerimientoDto } from '../../requerimientos/dto/requerimiento.dto';
import { RespuestaDto } from '../../respuestas/dto/respuesta.dto';

export class AdjuntoDto {
  @ApiPropertyOptional({
    description: 'ID del archivo',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsString()
  @IsOptional()
  @Expose()
  id?: string;

  @ApiProperty({
    description: 'Nombre del archivo',
    example: 'nombre-del-archivo',
  })
  @IsString()
  @MaxLength(100)
  @Expose()
  nombre: string;

  @ApiPropertyOptional({
    description: 'Título del archivo (obligatorio)',
    example: 'Archivo de prueba',
  })
  @IsString()
  @MaxLength(50)
  @IsNotEmpty()
  @IsOptional()
  @Expose()
  titulo?: string;

  @ApiProperty({
    description: 'Extensión del archivo',
    example: 'pdf',
  })
  @IsString()
  @MaxLength(255)
  @Expose()
  extension: string;

  @ApiProperty({
    description: 'Orden del archivo',
    example: 1,
  })
  @IsNumber()
  @IsNotEmpty()
  @Expose()
  orden: number;

  @ApiPropertyOptional({
    description: 'Ruta del archivo',
    example: 'path/to/file.pdf',
  })
  @IsString()
  @MaxLength(2048)
  @IsNotEmpty()
  @IsOptional()
  @Expose()
  path?: string;

  @ApiPropertyOptional({
    type: () => RequerimientoDto,
  })
  @ValidateNested()
  @Type(() => RequerimientoDto)
  @IsOptional()
  @Exclude()
  requerimiento?: RequerimientoDto;

  @ApiPropertyOptional({
    type: () => RespuestaDto,
  })
  @ValidateNested()
  @Type(() => RespuestaDto)
  @IsOptional()
  @Exclude()
  respuesta?: RespuestaDto;

  @ApiPropertyOptional({
    type: () => RequerimientoDto,
  })
  @ValidateNested({ each: true })
  @Type(() => RequerimientoDto)
  @IsOptional()
  @Exclude()
  requerimientoSolicitudAdjunto?: RequerimientoDto;
}
