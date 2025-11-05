import { ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString, MaxLength } from 'class-validator';
import { AdjuntoDto } from './adjunto.dto';

export class AdjuntoSolicitudDto extends OmitType(AdjuntoDto, [
  'titulo',
  'orden',
]) {
  @ApiPropertyOptional({
    description: 'Título del archivo (opcional)',
    example: 'Archivo de prueba',
  })
  @IsString()
  @MaxLength(50)
  @IsOptional()
  @Expose()
  titulo?: string;

  @ApiPropertyOptional({
    type: Number,
    default: 1,
  })
  @Type(() => Number)
  @IsNumber()
  @Expose()
  @IsOptional()
  orden: number = 1;
}
