import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { plainToInstance } from 'class-transformer';
import { FindOptionsRelations, Repository } from 'typeorm';
import { Transactional } from 'typeorm-transactional';
import { AdjuntosService } from '../adjuntos/adjuntos.service';
import { AdjuntoDto } from '../adjuntos/dto/adjunto.dto';
import { LambdaService } from '../aws/lambda/lambda.service';
import { PresignedUrlDTO } from '../aws/storage/dto/presigned-url.dto';
import { StorageService } from '../aws/storage/storage.service';
import { CeldasService } from '../celdas/celdas.service';
import { CeldaDto } from '../celdas/dto/celda.dto';
import { EnvironmentService } from '../config/environment.service';
import { EnvEnum } from '../config/types/enviroment.enum';
import { DestinatarioDto } from '../destinatarios/dto/destinatario.dto';
import { InteresadoDto } from '../interesados/dto/interesado.dto';
import { InteresadosService } from '../interesados/interesados.service';
import { CompressDto } from '../requerimientos/dto/compress.dto';
import { RespuestaEntity } from '../requerimientos/entities/respuesta.entity';
import EstadoEnum from '../requerimientos/enum/estado.enum';
import TipoRequerimientoEnum from '../requerimientos/enum/tipo-requerimiento.enum';
import { ObtenerUrlQueryDto } from './dto/obtener-url-query.dto';
import { RespuestaDto } from './dto/respuesta.dto';

@Injectable()
export class RespuestasService {
  constructor(
    @InjectRepository(RespuestaEntity)
    private readonly respuestaRepository: Repository<RespuestaEntity>,
    private readonly interesadosService: InteresadosService,
    private readonly adjuntosService: AdjuntosService,
    private readonly storageService: StorageService,
    private readonly configService: EnvironmentService,
    private readonly celdasService: CeldasService,
    private readonly lambdaService: LambdaService,
  ) {}

  @Transactional()
  async enviarRespuesta(
    destinatario: DestinatarioDto,
    respuestaDto: RespuestaDto,
  ): Promise<RespuestaDto> {
    this.validarRespuesta(destinatario, respuestaDto);
    const { tipo } = destinatario.requerimiento;

    const respuesta = await this.crearRespuesta(destinatario, {
      fecha: new Date(),
    });

    if (tipo === TipoRequerimientoEnum.CON_ARCHIVOS_ADJUNTOS) {
      respuesta.adjuntos = await this.insertarArchivos(
        respuesta,
        respuestaDto.adjuntos,
      );
    } else if (tipo === TipoRequerimientoEnum.PLAN_DE_ACCION) {
      respuesta.celdas = await this.insertarCeldas(
        respuesta,
        respuestaDto.celdas,
      );
    } else {
      throw new UnprocessableEntityException(
        'El requerimiento no es válido para enviar respuestas.',
      );
    }

    return plainToInstance(RespuestaDto, respuesta, {
      excludeExtraneousValues: true,
    });
  }

  private validarRespuesta(
    destinatario: DestinatarioDto,
    respuestaDto: RespuestaDto,
  ): void {
    const { celdas, adjuntos } = respuestaDto;
    const { plazos, tipo, estado } = destinatario.requerimiento;
    const plazoMasReciente = plazos.reduce((maxPlazo, plazoActual) => {
      return plazoActual.version > maxPlazo.version ? plazoActual : maxPlazo;
    });
    const fechaVencimiento = plazoMasReciente?.fechaVencimiento;

    const hoy = new Date();
    if (estado !== EstadoEnum.PUBLICADO) {
      throw new UnprocessableEntityException(
        'La respuesta solo puede ser enviada cuando el requerimiento está publicado.',
      );
    }
    if (fechaVencimiento && fechaVencimiento <= hoy) {
      throw new UnprocessableEntityException(
        `La respuesta no puede ser enviada porque la fecha de vencimiento del requerimiento (${fechaVencimiento}) ya ha expirado.`,
      );
    }
    if (tipo === TipoRequerimientoEnum.PLAN_DE_ACCION) {
      if (!celdas || celdas.length === 0) {
        throw new UnprocessableEntityException(
          'La respuesta no puede ser enviada porque no tiene celdas.',
        );
      }
      this.validarTiposDeDatosEnCeldas(destinatario, respuestaDto);
      this.validarFormularioPlanDeAccion(destinatario, respuestaDto);
    } else if (tipo === TipoRequerimientoEnum.CON_ARCHIVOS_ADJUNTOS) {
      if (!adjuntos || adjuntos.length === 0) {
        throw new UnprocessableEntityException(
          'La respuesta no puede ser enviada porque no tiene adjuntos.',
        );
      }
    } else {
      throw new UnprocessableEntityException(
        'La respuesta no puede ser enviada porque el requerimiento no es válido.',
      );
    }
  }

  validarTiposDeDatosEnCeldas(
    destinatario: DestinatarioDto,
    respuestaDto: RespuestaDto,
  ): void {
    const { celdas } = respuestaDto;
    const { formulario } = destinatario.requerimiento;
    const { columnas } = formulario;

    let cantidadDeFilasEnCeldasDeRespuesta: number = 0;
    celdas.forEach((celda) => {
      if (celda.fila > cantidadDeFilasEnCeldasDeRespuesta) {
        cantidadDeFilasEnCeldasDeRespuesta = celda.fila;
      }

      const columna = columnas.find(
        (columna) => columna.numero === celda.columna,
      );

      if (columna.respuesta) {
        this.celdasService.validarTiposDeDatos(celda, columna);
      }
    });

    let cantidadDeFilasEnCeldasDeRequerimiento: number = 0;
    destinatario.requerimiento.celdas.forEach((celda) => {
      if (celda.fila > cantidadDeFilasEnCeldasDeRequerimiento) {
        cantidadDeFilasEnCeldasDeRequerimiento = celda.fila;
      }
    });

    if (
      cantidadDeFilasEnCeldasDeRespuesta !==
      cantidadDeFilasEnCeldasDeRequerimiento
    ) {
      throw new UnprocessableEntityException(
        `La respuesta no puede ser enviada porque no tiene filas suficientes para toda las filas del requerimiento.`,
      );
    }
  }

  private validarFormularioPlanDeAccion(
    destinatario: DestinatarioDto,
    respuestaDto: RespuestaDto,
  ) {
    const { columnas } = destinatario.requerimiento.formulario;
    const { celdas } = respuestaDto;

    const columnaFechaInicio = columnas.find(
      (columna) => columna.nombre === 'Fecha Inicio',
    );
    const columnaFechaFin = columnas.find(
      (columna) => columna.nombre === 'Fecha Término',
    );

    if (!columnaFechaInicio || !columnaFechaFin) {
      throw new UnprocessableEntityException(
        'No se encontraron las columnas de fecha inicio y fecha fin en el formulario',
      );
    }

    const celdasFechaInicio = celdas.filter(
      (c) => c.columna === columnaFechaInicio.numero,
    );
    const celdasFechaFin = celdas.filter(
      (c) => c.columna === columnaFechaFin.numero,
    );

    if (celdasFechaInicio.length !== celdasFechaFin.length) {
      throw new UnprocessableEntityException(
        'La cantidad de celdas de fecha inicio y fecha fin no coincide',
      );
    }

    for (let i = 0; i < celdasFechaInicio.length; i++) {
      const celdaInicio = celdasFechaInicio[i];
      const celdaFin = celdasFechaFin[i];
      const fechaInicio = new Date(celdaInicio.valor);
      const fechaFin = new Date(celdaFin.valor);

      if (fechaInicio > fechaFin) {
        throw new UnprocessableEntityException(
          `La fecha de inicio ${fechaInicio} no puede ser posterior a la fecha de fin ${fechaFin} en la fila ${celdaFin.fila}.`,
        );
      }
    }

    if (celdasFechaFin.length > 1) {
      celdasFechaFin.sort((a, b) => a.fila - b.fila);
      const celdaUltimaFechaFin = celdasFechaFin[celdasFechaFin.length - 1];
      const ultimaFechaFin = new Date(celdaUltimaFechaFin.valor);
      celdasFechaFin.forEach((celda) => {
        const fechaFin = new Date(celda.valor);
        if (ultimaFechaFin < fechaFin) {
          throw new UnprocessableEntityException(
            `La ultima fecha de fin ${ultimaFechaFin} no puede ser posterior a la fecha de fin ${fechaFin} de la fila ${celda.fila}.`,
          );
        }
      });
    }
  }

  async crearRespuesta(
    destinatario: DestinatarioDto,
    dto: RespuestaDto,
  ): Promise<RespuestaDto> {
    const respuesta = this.respuestaRepository.create({
      ...dto,
      destinatario,
    });
    return this.respuestaRepository.save(respuesta);
  }

  async obtenerRespuesta(
    id: string,
    relaciones?: FindOptionsRelations<RespuestaEntity>,
  ): Promise<RespuestaDto> {
    const respuesta: RespuestaEntity = await this.respuestaRepository.findOne({
      where: {
        id: id,
      },
      relations: relaciones ?? {
        destinatario: {
          requerimiento: {
            plazos: true,
            formulario: {
              columnas: true,
            },
          },
        },
        adjuntos: true,
        celdas: true,
      },
    });

    if (!respuesta) {
      throw new NotFoundException(`La respuesta con ID ${id} no existe.`);
    }

    return plainToInstance(RespuestaDto, respuesta, {
      excludeExtraneousValues: true,
    });
  }

  async insertarCeldas(
    respuesta: RespuestaDto,
    celdasDto: CeldaDto[],
  ): Promise<CeldaDto[]> {
    const celdas = celdasDto?.map((celda) => {
      celda.respuesta = respuesta;
      return celda;
    });
    return celdas && celdas.length > 0
      ? this.celdasService.insertarCeldas(celdas)
      : [];
  }

  async insertarRespuestas(
    respuestas: RespuestaDto[],
  ): Promise<RespuestaDto[]> {
    const result = await this.respuestaRepository.insert(respuestas);
    return result.identifiers.map((respuesta, index) => {
      respuestas[index].id = respuesta.id;
      return respuestas[index];
    });
  }

  async insertarArchivos(
    respuesta: RespuestaDto,
    adjuntos: AdjuntoDto[],
  ): Promise<AdjuntoDto[]> {
    const bucketName = this.configService.get(
      EnvEnum.AWS_S3_BUCKET_NAME_RESPUESTAS,
    );
    const interesado = await this.interesadosService.obtenerInteresado(
      respuesta.destinatario.interesadoId,
    );
    const adjuntosDtos = await Promise.all(
      adjuntos.map(async (adjunto) => {
        adjunto.respuesta = respuesta;
        const path = this.generarPath(
          respuesta,
          adjunto.nombre,
          adjunto.extension,
          interesado,
        );
        const pathActualEsBorrador = adjunto.path.includes('/borrador/');
        if (pathActualEsBorrador) {
          await this.storageService.moverArchivo(
            bucketName,
            adjunto.path,
            path,
          );
        } else {
          await this.storageService.copiarArchivo(
            bucketName,
            adjunto.path,
            path,
          );
        }
        adjunto.path = path;
        return adjunto;
      }),
    );
    return this.adjuntosService.insertarAdjuntos(adjuntosDtos);
  }

  async obtenerUrlParaDescargarArchivo(
    respuestaId: string,
    obtenerUrlQueryDto: ObtenerUrlQueryDto,
  ): Promise<PresignedUrlDTO> {
    const respuesta = await this.obtenerRespuesta(respuestaId, {
      adjuntos: true,
      destinatario: true,
    });

    if (respuesta.adjuntos.length == 0) {
      return {
        url: null,
      };
    }

    const bucketName = this.configService.get(
      EnvEnum.AWS_S3_BUCKET_NAME_RESPUESTAS,
    );
    const lambdaFunctionName = this.configService.get(
      EnvEnum.AWS_LAMBDA_FUNCTION_NAME,
    );
    const interesado = await this.interesadosService.obtenerInteresado(
      respuesta.destinatario.interesadoId,
    );

    let key: string;

    if (obtenerUrlQueryDto.orden) {
      const adjunto = respuesta.adjuntos.find(
        (adjunto) => adjunto.orden === obtenerUrlQueryDto.orden,
      );
      if (!adjunto) {
        throw new BadRequestException(
          `El orden ${obtenerUrlQueryDto.orden} no es valido para la repuesta ${respuestaId}.`,
        );
      }
      key = adjunto.path;
    } else {
      const sources = respuesta.adjuntos.map((adjunto) => {
        return {
          bucket: bucketName,
          key: adjunto.path,
          archivePath: `${interesado.rutEmpresa}/${adjunto.nombre}.${adjunto.extension}`,
        };
      });

      const compress: CompressDto = {
        outputs: {
          bucket: this.configService.get(EnvEnum.AWS_S3_BUCKET_NAME_RESPUESTAS),
          key: `descargas/${interesado.rutEmpresa}.zip`,
        },
        sources,
      };

      await this.lambdaService.invokeLambda<CompressDto, CompressDto>(
        lambdaFunctionName,
        compress,
      );

      key = compress.outputs.key;
    }

    return this.storageService.obtenerUrlParaDescargarArchivo(bucketName, key);
  }

  private generarPath(
    respuesta: RespuestaDto,
    nombreArchivo: string,
    extension: string,
    interesado: InteresadoDto,
  ): string {
    const { correlativo } = respuesta.destinatario.requerimiento;
    return `respuestas/${correlativo}/${interesado.rutEmpresa}/${respuesta.id}/${nombreArchivo}.${extension}`;
  }
}
