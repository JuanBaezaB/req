import { ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsOptional, IsString } from 'class-validator';

export class SugerenciaDto {
  @ApiPropertyOptional({
    description: 'Correlativo del requerimiento',
    example: '123',
  })
  @IsString()
  @IsOptional()
  @Expose()
  correlativo?: number;

  @ApiPropertyOptional({
    description: 'Título del requerimiento',
    example: 'Requerimiento de prueba',
  })
  @IsString()
  @IsOptional()
  @Expose()
  titulo?: string;
}
