import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { ActionEnum } from '../../aws/storage/enum/action.enum';
import { TipoArchivoEnum } from '../../aws/storage/enum/tipo-archivo.enum';

export class ObtenerUrlQueryDto {
  @ApiProperty({
    description: 'Acción a realizar',
    enum: ActionEnum,
    required: true,
    type: String,
    example: ActionEnum.GET,
  })
  @IsString()
  @IsEnum(ActionEnum)
  action: string;

  @ApiProperty({
    description: 'Orden del archivo',
    required: true,
    type: Number,
    minimum: 1,
    example: 1,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  orden: number;

  @ApiProperty({
    description: 'Tipo de archivo',
    enum: TipoArchivoEnum,
    required: true,
    type: String,
    example: TipoArchivoEnum.REQUERIMIENTO,
  })
  @IsString()
  @IsEnum(TipoArchivoEnum)
  tipo: string;

  @ApiPropertyOptional({
    description: 'Nombre del archivo',
    name: 'archivo',
    required: false,
    type: String,
    example: 'nombre-del-archivo',
  })
  @IsOptional()
  @IsString()
  archivo?: string;

  @ApiPropertyOptional({
    description: 'Extensión del archivo',
    example: 'pdf',
    name: 'extension',
    required: false,
    type: String,
  })
  @IsOptional()
  @IsString()
  extension?: string;
}
