import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Exclude, Expose, Type } from 'class-transformer';
import {
  IsDateString,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { RequerimientoDto } from '../../requerimientos/dto/requerimiento.dto';

export class PlazoDto {
  @ApiPropertyOptional({
    description: 'ID del plazo',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsString()
  @IsOptional()
  @Expose()
  id?: string;

  @ApiProperty({
    description: 'Versión del plazo',
    example: 1,
  })
  @IsNumber()
  @Expose()
  version: number;

  @ApiPropertyOptional({
    description: 'Fecha de vencimiento del requerimiento',
    example: '2021-01-01T00:00:00.000Z',
  })
  @IsDateString()
  @IsOptional()
  @Expose()
  fechaVencimiento?: Date;

  @ApiProperty({
    type: () => RequerimientoDto,
    isArray: true,
  })
  @Type(() => RequerimientoDto)
  @ValidateNested()
  @IsObject()
  @IsOptional()
  @Exclude()
  requerimiento?: RequerimientoDto;
}
