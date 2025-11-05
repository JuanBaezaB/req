import { ApiPropertyOptional } from '@nestjs/swagger';
import { Exclude, Expose, Type } from 'class-transformer';
import {
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { RequerimientoDto } from '../../requerimientos/dto/requerimiento.dto';
import { ColumnaDto } from './columna.dto';

export class FormularioDto {
  @ApiPropertyOptional({
    description: 'ID del requerimiento',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsString()
  @IsOptional()
  @Expose()
  id?: string;

  @ApiPropertyOptional({
    description: 'Nombre del formulario',
    example: 'Formulario de prueba',
  })
  @IsString()
  @IsNotEmpty()
  @Expose()
  @IsOptional()
  nombre?: string;

  @ApiPropertyOptional({
    description: 'Columnas del formulario',
    type: () => ColumnaDto,
    isArray: true,
  })
  @Type(() => ColumnaDto)
  @ValidateNested({ each: true })
  @IsArray()
  @IsOptional()
  @Expose()
  columnas?: ColumnaDto[];

  @ApiPropertyOptional({
    description: 'Requerimientos del formulario',
    type: () => RequerimientoDto,
    isArray: true,
    readOnly: true,
  })
  @Type(() => RequerimientoDto)
  @ValidateNested({ each: true })
  @IsArray()
  @Exclude()
  @IsOptional()
  requerimientos?: RequerimientoDto[];
}
