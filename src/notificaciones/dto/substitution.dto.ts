import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsString } from 'class-validator';

export class SubstitutionsDto {
  @ApiProperty()
  @IsString({ each: true })
  @IsArray()
  '-subject-': string[];

  @ApiProperty()
  @IsString({ each: true })
  @IsArray()
  '-numero_requerimiento-': string[];

  @ApiProperty()
  @IsString({ each: true })
  @IsArray()
  '-titulo_requerimiento-': string[];

  @ApiProperty()
  @IsString({ each: true })
  @IsArray()
  '-fecha_vencimiento_requerimiento-': string[];

  @ApiProperty()
  @IsString({ each: true })
  @IsArray()
  '-fecha_publicacion_requerimiento-': string[];
}
