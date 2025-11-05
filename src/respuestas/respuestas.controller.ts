import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiInternalServerErrorResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { PresignedUrlDTO } from '../aws/storage/dto/presigned-url.dto';
import { ObtenerUrlQueryDto } from './dto/obtener-url-query.dto';
import { RespuestaDto } from './dto/respuesta.dto';
import { RespuestasService } from './respuestas.service';

@Controller({
  path: 'respuestas',
  version: '1',
})
@ApiTags('Respuestas')
export class RespuestasController {
  constructor(private readonly respuestasService: RespuestasService) {}

  @Get('/:id')
  @ApiOperation({
    description:
      'Obtiene el detalle completo de una respuesta por su ID, incluyendo destinatario, requerimiento (con plazos y formulario), celdas y adjuntos.',
    summary: 'Obtener respuesta por ID',
    operationId: 'get-obtener-respuesta',
  })
  @ApiOkResponse({
    description: 'Devuelve la respuesta por ID',
    type: RespuestaDto,
  })
  @ApiNotFoundResponse({
    description: 'Not found',
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
  })
  @ApiParam({
    name: 'id',
    example: 'C1F414AB-525A-43B8-B99A-2B3530FDC926',
  })
  obtenerRespuesta(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<RespuestaDto> {
    return this.respuestasService.obtenerRespuesta(id);
  }

  @Post(':id/presign-download')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    description:
      "Genera una URL prefirmada de AWS S3 para descargar adjuntos de una respuesta. Si se envía el parámetro 'orden', descarga solo ese adjunto (por su orden). Si no se envía 'orden', comprime todos los adjuntos de la respuesta en un .zip mediante una función Lambda y retorna la URL de descarga del .zip. Si la respuesta no tiene adjuntos o el 'orden' no existe, se retorna un objeto con 'url' igual a null.",
    summary: 'Generar URL prefirmada de descarga',
    operationId: 'post-generar-url-prefirmada-descarga',
  })
  @ApiOkResponse({
    description: 'Genera URL',
    type: PresignedUrlDTO,
  })
  @ApiBadRequestResponse({
    description: 'Bad request error',
  })
  @ApiNotFoundResponse({
    description: 'Not found',
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
  })
  @ApiParam({
    name: 'id',
    required: true,
    example: '60288df5-4440-4827-b9fd-63a97752c549',
  })
  obtenerUrlParaDescargarArchivo(
    @Param('id', new ParseUUIDPipe())
    id: string,
    @Query() obtenerUrlQueryDto: ObtenerUrlQueryDto,
  ): Promise<PresignedUrlDTO> {
    return this.respuestasService.obtenerUrlParaDescargarArchivo(
      id,
      obtenerUrlQueryDto,
    );
  }
}
