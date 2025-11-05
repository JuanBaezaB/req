import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsNotEmpty,
  IsOptional,
  ValidateNested,
} from 'class-validator';
import { CeldaDto } from '../../celdas/dto/celda.dto';
import { RespuestaAdjuntoDto } from '../../adjuntos/dto/respuesta-adjunto.dto';

export class EnviarRespuestaDto {
  @ApiPropertyOptional({
    type: RespuestaAdjuntoDto,
    isArray: true,
    description: 'Adjuntos',
  })
  @IsNotEmpty()
  @IsArray()
  @Type(() => RespuestaAdjuntoDto)
  @ValidateNested({ each: true })
  @ArrayMinSize(1, {
    message: 'Al menos un adjunto es requerido.',
  })
  @IsOptional()
  adjuntos: RespuestaAdjuntoDto[];

  @ApiPropertyOptional({
    type: CeldaDto,
    isArray: true,
    description: 'Celdas',
  })
  @IsNotEmpty()
  @IsArray()
  @Type(() => CeldaDto)
  @ValidateNested({ each: true })
  @ArrayMinSize(1, {
    message: 'Al menos una celda es requerida.',
  })
  @IsOptional()
  celdas?: CeldaDto[];
}
