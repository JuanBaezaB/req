import { PartialType } from '@nestjs/swagger';
import { RespuestaDto } from '../../respuestas/dto/respuesta.dto';

export class ActualizarRespuestaDto extends PartialType(RespuestaDto) {}
