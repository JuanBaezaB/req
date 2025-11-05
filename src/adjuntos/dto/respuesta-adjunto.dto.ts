import { ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { AdjuntoDto } from './adjunto.dto';

export class RespuestaAdjuntoDto extends OmitType(AdjuntoDto, ['titulo']) {
  @ApiPropertyOptional({
    description: 'Título del archivo (opcional)',
    example: 'Archivo de prueba',
  })
  @IsString()
  @MaxLength(50)
  @IsOptional()
  @Expose()
  titulo?: string;
}
