import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { TipoColumnaEnum } from '../enum/tipo-columna.enum';
import { FormularioDto } from './formulario.dto';

export class ColumnaDto {
  @ApiPropertyOptional({
    description: 'ID de la columna',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsString()
  @IsOptional()
  @Expose()
  id?: string;

  @ApiProperty({
    description: 'Nombre de la columna',
    example: 'Nombre de la columna',
  })
  @IsString()
  @IsNotEmpty()
  @Expose()
  nombre: string;

  @ApiProperty({
    description: 'Numero de la columna',
    example: 1,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Expose()
  numero: number;

  @ApiProperty({
    description: 'Tipo de la columna',
    example: TipoColumnaEnum.BOOLEAN,
    enum: TipoColumnaEnum,
  })
  @IsEnum(TipoColumnaEnum)
  @Expose()
  tipo: TipoColumnaEnum;

  @ApiProperty({
    description: 'True si la columna la completa el coordinado',
    example: true,
  })
  @IsBoolean()
  @Expose()
  respuesta: boolean;

  @ApiProperty({
    description: 'True si la columna es visible',
    example: true,
  })
  @IsBoolean()
  @Expose()
  visible: boolean;

  @ApiProperty({
    type: () => FormularioDto,
    example: '123e4567-e89b-12d3-a456-426614174000',
    description: 'Formulario de la columna',
  })
  @Type(() => FormularioDto)
  @ValidateNested()
  @IsObject()
  @Expose()
  formulario: FormularioDto;
}
