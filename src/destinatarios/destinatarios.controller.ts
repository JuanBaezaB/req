import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiInternalServerErrorResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { PresignedUrlWithMetadataDTO } from '../aws/storage/dto/presigned-url-with-metadata.dto';
import { type RequestWithUserInfo } from '../guards/interfaces/request-with-user-info.interface';
import { UserInfoGuard } from '../guards/user-info.guard';
import { RespuestaDto } from '../respuestas/dto/respuesta.dto';
import { DestinatariosService } from './destinatarios.service';

@Controller({
  path: 'destinatarios',
  version: '1',
})
@ApiTags('Destinatarios')
export class DestinatariosController {
  constructor(private readonly destinatariosService: DestinatariosService) {}

  @Get('/:id/respuestas/last')
  @ApiOperation({
    description:
      'Obtiene la última respuesta válida de un destinatario específico, filtrando únicamente las respuestas enviadas antes de la fecha de vencimiento del plazo más reciente del requerimiento. Si no existen respuestas o ninguna fue enviada dentro del plazo vigente, retorna NotFoundException. Incluye todos los datos relacionados: adjuntos, celdas y datos del destinatario.',
    summary: 'Obtener última respuesta válida del destinatario',
    operationId: 'get-ultima-respuesta-destinatario',
  })
  @ApiOkResponse({
    type: RespuestaDto,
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
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  obtenerUltimaRespuesta(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<RespuestaDto> {
    return this.destinatariosService.obtenerUltimaRespuesta(id);
  }

  @Post('/:id/responder')
  @HttpCode(HttpStatus.OK)
  @UseGuards(UserInfoGuard)
  @ApiOperation({
    description:
      'Procesa y registra la respuesta de un destinatario específico, validando previamente: estado del requerimiento (debe estar PUBLICADO), fecha de vencimiento no expirada, y contenido según tipo (adjuntos para CON_ARCHIVOS_ADJUNTOS o celdas válidas para PLAN_DE_ACCION). Crea la respuesta con timestamp actual, persiste adjuntos o celdas según corresponda, genera auditoría del envío, y retorna la respuesta completa procesada.',
    summary: 'Enviar respuesta del destinatario',
    operationId: 'post-enviar-respuesta-destinatario',
  })
  @ApiOkResponse({
    description: 'Enviar respuesta',
    type: RespuestaDto,
  })
  @ApiBadRequestResponse({
    description: 'Bad request error',
  })
  @ApiNotFoundResponse({
    description: 'Not found',
  })
  @ApiUnprocessableEntityResponse({
    description: 'Unprocessable entity error',
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
  })
  @ApiParam({
    name: 'id',
    required: true,
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  enviarRespuesta(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: RespuestaDto,
    @Request() request: RequestWithUserInfo,
  ): Promise<RespuestaDto> {
    return this.destinatariosService.enviarRespuesta(id, dto, request.userInfo);
  }

  @Post('/respuestas/presign-upload')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    description:
      'Genera una URL prefirmada de AWS S3 para cargar archivos temporales de respuestas en estado borrador. Crea automáticamente un path único usando UUID en la estructura "respuestas/borrador/{uuid}". La URL tiene tiempo de expiración limitado y está dirigida al bucket específico de respuestas. Incluye metadata adicional con el path generado para referencia posterior.',
    summary: 'Generar URL prefirmada de carga para respuesta',
    operationId: 'post-generar-url-prefirmada-respuesta',
  })
  @ApiOkResponse({
    description: 'Genera URL',
    type: PresignedUrlWithMetadataDTO,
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
  obtenerUrlParaCargarArchivo(): Promise<PresignedUrlWithMetadataDTO> {
    return this.destinatariosService.obtenerUrlParaCargarArchivo();
  }
}
