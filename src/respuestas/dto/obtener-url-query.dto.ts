import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min } from 'class-validator';

export class ObtenerUrlQueryDto {
  @ApiPropertyOptional({
    description: 'Orden del archivo',
    type: Number,
    minimum: 1,
    example: 1,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  orden?: number;
}
