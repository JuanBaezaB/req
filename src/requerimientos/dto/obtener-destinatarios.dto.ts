import { ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  ValidateNested,
} from 'class-validator';
import { InteresadoDto } from '../../interesados/dto/interesado.dto';
import { BothOrNone } from '../decorators/both-or-none.decorator';
import RespuestaEnum from '../enum/respuesta.enum';

export class ObtenerDestinatariosDto {
  @ApiPropertyOptional({
    description: 'Estados del requerimiento',
    example: [RespuestaEnum.SI, RespuestaEnum.NO],
    name: 'respuesta',
    enum: RespuestaEnum,
    isArray: true,
  })
  @IsArray()
  @IsEnum(RespuestaEnum, { each: true })
  @IsOptional()
  respuesta?: RespuestaEnum[];

  @ApiPropertyOptional({
    description: 'Fecha de inicio del rango.',
    required: true,
    type: Date,
    example: '2021-01-01T00:00:00.000Z',
  })
  @IsDateString()
  @IsNotEmpty()
  @IsOptional()
  @BothOrNone('fechaFin', {
    message: 'Debe proporcionar tanto fechaInicio como fechaFin o ninguna',
  })
  fechaInicio: Date;

  @ApiPropertyOptional({
    description: 'Fecha de fin del rango.',
    name: 'fechaFin',
    required: true,
    type: Date,
    example: '2021-01-01T00:00:00.000Z',
  })
  @IsDateString()
  @IsNotEmpty()
  @IsOptional()
  @BothOrNone('fechaInicio', {
    message: 'Debe proporcionar tanto fechaInicio como fechaFin o ninguna',
  })
  fechaFin: Date;

  @ApiPropertyOptional({
    description: 'Interesados',
    type: () => InteresadoDto,
    isArray: true,
  })
  @ValidateNested({ each: true })
  @Type(() => InteresadoDto)
  @IsOptional()
  @Expose()
  interesados: InteresadoDto[];
}
