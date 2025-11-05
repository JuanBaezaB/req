import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import {
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { RequerimientoDto } from '../../requerimientos/dto/requerimiento.dto';
import { RespuestaDto } from '../../respuestas/dto/respuesta.dto';

export class DestinatarioDto {
  @ApiPropertyOptional({
    description: 'ID del destinatario',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsString()
  @IsOptional()
  @Expose()
  id?: string;

  @ApiPropertyOptional({
    description: 'ID del interesado',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsString()
  @IsNotEmpty()
  @IsOptional()
  @Expose()
  interesadoId?: string;

  @ApiPropertyOptional({
    description: 'ID del To Do',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsString()
  @IsNotEmpty()
  @IsOptional()
  @Expose()
  todoId?: string;

  @ApiProperty({
    type: () => RequerimientoDto,
    isArray: true,
  })
  @Type(() => RequerimientoDto)
  @ValidateNested()
  @IsObject()
  @IsOptional()
  @Expose()
  requerimiento?: RequerimientoDto;

  @ApiPropertyOptional({
    description: 'Respuestas del requerimiento asociada a este destinatario',
    type: () => RespuestaDto,
    isArray: true,
  })
  @ValidateNested({ each: true })
  @Type(() => RespuestaDto)
  @IsOptional()
  @Expose()
  respuestas?: RespuestaDto[];

  @ApiPropertyOptional({
    description: 'RUT del destinatario',
    example: '12345678901',
  })
  @IsString()
  @IsOptional()
  @Expose()
  rut?: string;

  @ApiPropertyOptional({
    description: 'Nombre del destinatario',
    example: 'Juan',
  })
  @IsString()
  @IsOptional()
  @Expose()
  nombre?: string;
}
