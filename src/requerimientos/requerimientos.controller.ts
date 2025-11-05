import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiInternalServerErrorResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { PresignedUrlDTO } from '../aws/storage/dto/presigned-url.dto';
import { DestinatarioDto } from '../destinatarios/dto/destinatario.dto';
import { type RequestWithUserInfo } from '../guards/interfaces/request-with-user-info.interface';
import { UserInfoGuard } from '../guards/user-info.guard';
import { InteresadoDto } from '../interesados/dto/interesado.dto';
import { DestinatariosDto } from './dto/destinatarios.dto';
import { ObtenerDestinatariosDto } from './dto/obtener-destinatarios.dto';
import { ObtenerRequerimientosQueryDto } from './dto/obtener-requerimientos-query.dto';
import { ObtenerSugerenciasQueryDto } from './dto/obtener-sugerencias-query.dto';
import { ObtenerUrlQueryDto } from './dto/obtener-url-query.dto';
import { RequerimientoPageDto } from './dto/requerimiento-page.dto';
import { RequerimientoParcialDto } from './dto/requerimiento-parcial.dto';
import { RequerimientoDto } from './dto/requerimiento.dto';
import { SugerenciaDto } from './dto/sugerencia.dto';
import EstadoEnum from './enum/estado.enum';
import { RequerimientosService } from './requerimientos.service';

@Controller({
  path: 'requerimientos',
  version: '1',
})
@ApiTags('Requerimientos')
export class RequerimientosController {
  constructor(private readonly requerimientosService: RequerimientosService) {}

  @Post('/:id/publicar')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(UserInfoGuard)
  @ApiOperation({
    description:
      "Publica un requerimiento validando previamente su estado (debe estar en 'BORRADOR'), campos obligatorios (título, referencia, solicitud, destinatarios), fecha de vencimiento no expirada, y contenido específico según tipo (adjuntos para 'CON_ARCHIVOS_ADJUNTOS' o formulario válido para 'PLAN_DE_ACCION'). Al publicar, cambia el estado a 'PUBLICADO', registra fecha de publicación, crea auditoría y ejecuta tareas asíncronas: creación de ToDos para destinatarios y envío de notificaciones por email a interesados.",
    summary: 'Publicar requerimiento',
    operationId: 'post-publicar-requerimiento',
  })
  @ApiNoContentResponse({
    description: 'Publicar requerimiento',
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
  publicarRequerimiento(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Request() request: RequestWithUserInfo,
  ): Promise<void> {
    return this.requerimientosService.publicarRequerimiento(
      id,
      request.userInfo,
    );
  }

  @Post('/cerrar')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    description: `Cierra masivamente todos los requerimientos en estado '${EstadoEnum.PUBLICADO}' cuya fecha de vencimiento más reciente esté dentro de los últimos 7 días, cambiando su estado a '${EstadoEnum.CERRADO}'. Esta operación es típicamente ejecutada por procesos automatizados para cerrar requerimientos vencidos.`,
    summary: 'Cerrar requerimientos vencidos',
    operationId: 'post-cerrar-requerimientos',
  })
  @ApiNoContentResponse({
    description: 'Cerrar requerimiento',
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
  cerrarRequerimientos(): Promise<void> {
    return this.requerimientosService.cerrarRequerimientos();
  }

  @Post()
  @ApiOperation({
    description:
      'Crea un nuevo requerimiento en estado BORRADOR con todos sus datos relacionados (destinatarios, celdas, adjuntos según tipo). Si no se especifica fecha de vencimiento, se asigna automáticamente una fecha un año en el futuro. El requerimiento se crea con un plazo inicial (versión 1) y se genera un correlativo único. Retorna la representación completa del requerimiento creado.',
    summary: 'Crear requerimiento',
    operationId: 'post-crear-requerimiento',
  })
  @ApiOkResponse({
    description: 'Crea un requerimiento',
    type: RequerimientoDto,
  })
  @ApiBadRequestResponse({
    description: 'Bad request error',
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
  })
  crearRequerimiento(@Body() dto: RequerimientoDto): Promise<RequerimientoDto> {
    return this.requerimientosService.crear(dto);
  }

  @Post('/:id/aplazar')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    description:
      'Aplaza un requerimiento que debe estar en estado PUBLICADO, agregando un nuevo plazo con fecha de vencimiento futura (mayor a la fecha actual y al vencimiento actual). Incrementa la versión del plazo y ejecuta tareas asíncronas: actualización de fechas en ToDos existentes y envío de notificaciones a interesados sobre el aplazamiento. Retorna el requerimiento con el nuevo plazo aplicado.',
    summary: 'Aplazar requerimiento (agregar nuevo plazo)',
    operationId: 'post-aplazar-requerimiento',
  })
  @ApiOkResponse({
    description: 'Clonar requerimiento',
    type: RequerimientoParcialDto,
  })
  @ApiBadRequestResponse({
    description: 'Bad request error',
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
  aplazarRequerimiento(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: RequerimientoParcialDto,
  ): Promise<RequerimientoDto> {
    return this.requerimientosService.aplazarRequerimiento(id, dto);
  }

  @Put('/:id')
  @ApiOperation({
    description:
      'Actualiza completamente un requerimiento que debe estar en estado BORRADOR. Elimina y recrea todas las relaciones existentes (destinatarios, celdas, adjuntos, plazos). Si se proporciona una nueva fecha de vencimiento, crea un nuevo plazo incrementando la versión. Mantiene el ID y correlativo originales. Las colecciones relacionadas se reemplazan completamente según el tipo de requerimiento (adjuntos para CON_ARCHIVOS_ADJUNTOS, celdas para PLAN_DE_ACCION).',
    summary: 'Actualizar requerimiento',
    operationId: 'put-actualizar-requerimiento',
  })
  @ApiOkResponse({
    description: 'Actualiza un requerimiento',
    type: RequerimientoDto,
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
  actualizarRequerimiento(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: RequerimientoDto,
  ): Promise<RequerimientoDto> {
    return this.requerimientosService.actualizar(id, dto);
  }

  @Delete('/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    description:
      'Elimina completamente un requerimiento y todas sus relaciones (destinatarios, celdas, adjuntos, plazos) si está en estado BORRADOR. Si el requerimiento no existe, la operación se ejecuta sin error. Solo permite eliminación de requerimientos en borrador para mantener integridad de datos de requerimientos ya publicados.',
    summary: 'Eliminar requerimiento',
    operationId: 'delete-eliminar-requerimiento',
  })
  @ApiNoContentResponse({
    description: 'Eliminar requerimiento',
  })
  @ApiBadRequestResponse({
    description: 'Bad request error',
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
  })
  @ApiParam({
    name: 'id',
    required: true,
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  eliminarRequerimiento(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<void> {
    return this.requerimientosService.eliminarRequerimiento(id);
  }

  @Get(':id/url')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    description:
      'Genera URLs prefirmadas de AWS S3 para operaciones de archivos del requerimiento. Para descarga (GET): localiza el adjunto por orden y tipo (SOLICITUD o REQUERIMIENTO) y genera URL de descarga. Para carga (PUT): genera URL de carga usando el patrón "requerimientos/{correlativo}/{nombre}.{extensión}". Las URLs tienen tiempo de expiración limitado por seguridad.',
    summary: 'Generar URL prefirmada de archivo',
    operationId: 'get-obtener-url-prefirmada',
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
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  obtenerUrl(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() dto: ObtenerUrlQueryDto,
  ): Promise<PresignedUrlDTO> {
    return this.requerimientosService.obtenerUrl(id, dto);
  }

  @Get('/sugerencias')
  @HttpCode(HttpStatus.OK)
  @UseGuards(UserInfoGuard)
  @ApiOperation({
    description:
      'Proporciona sugerencias de autocompletado para campos específicos de requerimientos, filtrando por coincidencia parcial del valor en el campo especificado. Busca dentro de un rango de fechas de vencimiento (máximo 2 años de diferencia) y limita los resultados. Útil para interfaces de usuario que requieren autocompletado en formularios de búsqueda o creación.',
    summary: 'Obtener sugerencias de autocompletado',
    operationId: 'get-obtener-sugerencias',
  })
  @ApiOkResponse({
    description: 'Obtener sugerencias',
    type: SugerenciaDto,
    isArray: true,
  })
  @ApiBadRequestResponse({
    description: 'Bad request error',
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
  })
  obtenerSugerencias(
    @Query() dto: ObtenerSugerenciasQueryDto,
    @Request() request: RequestWithUserInfo,
  ): Promise<SugerenciaDto[]> {
    return this.requerimientosService.obtenerSugerencias(dto, request.userInfo);
  }

  @Get()
  @HttpCode(HttpStatus.OK)
  @UseGuards(UserInfoGuard)
  @ApiOperation({
    description:
      'Obtiene una lista paginada de requerimientos con filtros opcionales por correlativo (coincidencia parcial), título (coincidencia parcial), estados múltiples, y rango de fechas de vencimiento. Incluye relaciones completas: adjuntos, formularios con columnas, plazos, y celdas. Los resultados se ordenan por correlativo descendente y se valida que el rango de fechas no exceda 2 años.',
    summary: 'Listar requerimientos (paginado y filtrado)',
    operationId: 'get-obtener-requerimientos',
  })
  @ApiOkResponse({
    description: 'Obtener requerimientos',
    type: RequerimientoPageDto,
  })
  @ApiBadRequestResponse({
    description: 'Bad request error',
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
  })
  obtenerRequerimientos(
    @Query() dto: ObtenerRequerimientosQueryDto,
    @Request() request: RequestWithUserInfo,
  ): Promise<RequerimientoPageDto> {
    return this.requerimientosService.obtenerRequerimientos(
      dto,
      request.userInfo,
    );
  }

  @Get('/:id')
  @ApiOperation({
    description:
      'Obtiene el detalle completo de un requerimiento por su ID, incluyendo todas las relaciones: formulario con columnas, celdas con datos, destinatarios con sus respuestas, adjuntos del requerimiento, adjunto de solicitud, y todos los plazos históricos. Calcula automáticamente el vencimiento actual basado en el plazo con mayor versión. Lanza NotFoundException si no existe.',
    summary: 'Obtener requerimiento por ID',
    operationId: 'get-obtener-requerimiento',
  })
  @ApiOkResponse({
    type: RequerimientoDto,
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
  obtenerRequerimiento(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<RequerimientoDto> {
    return this.requerimientosService.obtenerRequerimiento(id);
  }

  @Get('/:id/interesados')
  @ApiOperation({
    description:
      'Obtiene la lista de interesados asociados a un requerimiento específico..',
    summary: 'Obtener interesados del requerimiento',
    operationId: 'get-obtener-interesados-requerimiento',
  })
  @ApiCreatedResponse({
    type: InteresadoDto,
    isArray: true,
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
  obtenerInteresados(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<InteresadoDto[]> {
    return this.requerimientosService.obtenerInteresados(id);
  }

  @Post('/:id/destinatarios')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    description:
      'Obtiene la lista de destinatarios de un requerimiento específico, incluyendo información sobre sus respuestas y estado de cumplimiento. Permite filtrar por diferentes criterios según el DTO proporcionado.',
    summary: 'Obtener destinatarios del requerimiento',
    operationId: 'post-obtener-destinatarios-requerimiento',
  })
  @ApiOkResponse({
    type: DestinatarioDto,
    isArray: true,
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
  obtenerDestinatarios(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ObtenerDestinatariosDto,
  ): Promise<DestinatarioDto[]> {
    return this.requerimientosService.obtenerDestinatarios(id, dto);
  }

  @Post('/:id/destinatarios/recordar')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    description:
      'Envía recordatorios por email a todos los destinatarios de un requerimiento que aún no han respondido.',
    summary: 'Enviar recordatorio a destinatarios no respondidos',
    operationId: 'post-enviar-recordatorio-destinatarios',
  })
  @ApiOkResponse({
    type: DestinatarioDto,
    isArray: true,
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
  enviarRecordatorioNoRespondidos(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<void> {
    return this.requerimientosService.enviarRecordatorioNoRespondidos(id);
  }

  @Post('/:id/destinatarios/presign-download')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    description:
      "Genera una URL prefirmada de AWS S3 para descargar un archivo .zip con los adjuntos de la última respuesta de los destinatarios de un requerimiento en estado PUBLICADO o CERRADO. Si el arreglo 'destinatarios' se envía vacío, se incluyen todos los destinatarios del requerimiento. Aunque el cuerpo recibe un arreglo de destinatarios, en cada objeto solo debe enviarse el campo 'id' del destinatario. Si el requerimiento no tiene respuestas para los destinatarios considerados, se retorna un objeto con 'url' igual a null.",
    summary: 'Generar URL prefirmada de descarga de respuestas',
    operationId: 'post-generar-url-prefirmada-descarga-respuestas',
  })
  @ApiOkResponse({
    type: PresignedUrlDTO,
    description: 'URL prefirmada de descarga de respuestas',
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
  obtenerUrlDescargaRespuestas(
    @Param('id', new ParseUUIDPipe())
    id: string,
    @Body() dto: DestinatariosDto,
  ): Promise<PresignedUrlDTO> {
    return this.requerimientosService.obtenerUrlDescargaRespuestas(id, dto);
  }
}
