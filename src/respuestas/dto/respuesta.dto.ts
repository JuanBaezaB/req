import { ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsNotEmpty,
  IsObject,
  IsOptional,
  ValidateNested,
} from 'class-validator';
import { AdjuntoDto } from '../../adjuntos/dto/adjunto.dto';
import { CeldaDto } from '../../celdas/dto/celda.dto';
import { DestinatarioDto } from '../../destinatarios/dto/destinatario.dto';

export class RespuestaDto {
  @ApiPropertyOptional({
    description: 'ID de la respuesta',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @Expose()
  @IsOptional()
  id?: string;

  @ApiPropertyOptional({
    description: 'Fecha de la respuesta',
    example: '2021-01-01T00:00:00.000Z',
  })
  @IsDateString()
  @Expose()
  @IsOptional()
  fecha?: Date;

  @ApiPropertyOptional({
    type: () => DestinatarioDto,
    description: 'Destinatario de la respuesta',
    isArray: true,
  })
  @Type(() => DestinatarioDto)
  @ValidateNested()
  @IsObject()
  @IsOptional()
  @Expose()
  destinatario?: DestinatarioDto;

  @ApiPropertyOptional({
    type: () => AdjuntoDto,
    isArray: true,
    description: 'Adjuntos de la respuesta',
  })
  @IsArray()
  @IsOptional()
  @Type(() => AdjuntoDto)
  @ValidateNested({ each: true })
  @Expose()
  adjuntos?: AdjuntoDto[];

  @ApiPropertyOptional({
    type: () => CeldaDto,
    isArray: true,
    description: 'Celdas del requerimiento',
  })
  @ValidateNested({ each: true })
  @Type(() => CeldaDto)
  @IsNotEmpty()
  @IsOptional()
  @Expose()
  celdas?: CeldaDto[];
}
