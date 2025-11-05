import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Exclude, Expose, Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { RequerimientoDto } from '../../requerimientos/dto/requerimiento.dto';
import { RespuestaDto } from '../../respuestas/dto/respuesta.dto';

export class CeldaDto {
  @ApiPropertyOptional({
    description: 'ID de la celda',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsString()
  @IsOptional()
  @Expose()
  id?: string;

  @ApiProperty({
    description: 'Fila de la celda',
    example: 1,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Expose()
  fila: number;

  @ApiProperty({
    description: 'Columna de la celda',
    example: 1,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Expose()
  columna: number;

  @ApiPropertyOptional({
    description: 'Valor de la celda',
    example: 'Valor de la celda',
  })
  @IsString()
  @IsOptional()
  @Expose()
  valor?: string;

  @ApiPropertyOptional({
    type: () => RequerimientoDto,
    description: 'Requerimiento de la celda',
  })
  @Type(() => RequerimientoDto)
  @ValidateNested()
  @IsOptional()
  @Exclude()
  requerimiento?: RequerimientoDto;

  @ApiPropertyOptional({
    type: () => RespuestaDto,
    description: 'Respuesta de la celda',
  })
  @Type(() => RespuestaDto)
  @ValidateNested()
  @IsOptional()
  @Exclude()
  respuesta?: RespuestaDto;
}
