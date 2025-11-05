import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { plainToInstance } from 'class-transformer';
import { FindOneOptions, FindOptionsRelations, Repository } from 'typeorm';
import { Transactional } from 'typeorm-transactional';
import { AdjuntosService } from '../adjuntos/adjuntos.service';
import { AdjuntoDto } from '../adjuntos/dto/adjunto.dto';
import { AuditoriasService } from '../auditorias/auditorias.service';
import { TablaEnum } from '../auditorias/enum/tabla.enum';
import { LambdaService } from '../aws/lambda/lambda.service';
import { PresignedUrlDTO } from '../aws/storage/dto/presigned-url.dto';
import { ActionEnum } from '../aws/storage/enum/action.enum';
import { TipoArchivoEnum } from '../aws/storage/enum/tipo-archivo.enum';
import { StorageService } from '../aws/storage/storage.service';
import { CeldasService } from '../celdas/celdas.service';
import { CeldaDto } from '../celdas/dto/celda.dto';
import { EnvironmentService } from '../config/environment.service';
import { EnvEnum } from '../config/types/enviroment.enum';
import { DestinatariosService } from '../destinatarios/destinatarios.service';
import { DestinatarioDto } from '../destinatarios/dto/destinatario.dto';
import { UserInfoDto } from '../guards/dtos/user-info.dto';
import { InteresadoDto } from '../interesados/dto/interesado.dto';
import { InteresadosService } from '../interesados/interesados.service';
import { LoggerService } from '../logger/logger.service';
import NotificacionesEnum from '../notificaciones/enum/notificaciones.enum';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { PaginationService } from '../pagination/pagination.service';
import { PlazoDto } from '../plazos/dto/plazo.dto';
import { PlazosService } from '../plazos/plazos.service';
import { RespuestaDto } from '../respuestas/dto/respuesta.dto';
import { ToDoDto } from '../to-do/dto/to-do.dto';
import { ToDoService } from '../to-do/to-do.service';
import { CompressDto } from './dto/compress.dto';
import { DestinatariosDto } from './dto/destinatarios.dto';
import { ObtenerDestinatariosDto } from './dto/obtener-destinatarios.dto';
import { ObtenerRequerimientosQueryDto } from './dto/obtener-requerimientos-query.dto';
import { ObtenerSugerenciasQueryDto } from './dto/obtener-sugerencias-query.dto';
import { ObtenerUrlQueryDto } from './dto/obtener-url-query.dto';
import { RequerimientoPageDto } from './dto/requerimiento-page.dto';
import { RequerimientoParcialDto } from './dto/requerimiento-parcial.dto';
import { RequerimientoDto } from './dto/requerimiento.dto';
import { SugerenciaDto } from './dto/sugerencia.dto';
import { PlazoEntity } from './entities/plazo.entity';
import { RequerimientoEntity } from './entities/requerimiento.entity';
import AccionEnum from './enum/accion.enum';
import EstadoEnum from './enum/estado.enum';
import RespuestaEnum from './enum/respuesta.enum';
import TipoRequerimientoEnum from './enum/tipo-requerimiento.enum';
import { ParametrosQuery } from './intefaces/consulta-params.inteface';
import { DestinatarioRawData } from './intefaces/destinatarios-raw-data.interfaces';

@Injectable()
export class RequerimientosService {
  constructor(
    @InjectRepository(RequerimientoEntity)
    private readonly requerimientoRepository: Repository<RequerimientoEntity>,
    private readonly adjuntosService: AdjuntosService,
    private readonly toDoService: ToDoService,
    private readonly configService: EnvironmentService,
    private readonly storageService: StorageService,
    private readonly notificacionesService: NotificacionesService,
    private readonly paginationService: PaginationService,
    private readonly logger: LoggerService,
    private readonly auditoriasService: AuditoriasService,
    private readonly celdasService: CeldasService,
    private readonly destinatariosService: DestinatariosService,
    private readonly plazosService: PlazosService,
    private readonly interesadosService: InteresadosService,
    private readonly lambdaService: LambdaService,
  ) {}

  async crear(requerimientoDto: RequerimientoDto): Promise<RequerimientoDto> {
    let fechaVencimiento = new Date(requerimientoDto.vencimiento);
    if (!requerimientoDto.vencimiento || isNaN(fechaVencimiento.getTime())) {
      const hoy = new Date();
      fechaVencimiento = new Date(hoy);
      fechaVencimiento.setFullYear(hoy.getFullYear() + 1);
      fechaVencimiento.setHours(23, 59, 59, 999);
    }

    const plazoDto: PlazoDto = {
      fechaVencimiento: fechaVencimiento,
      version: 1,
    };
    requerimientoDto.plazos = [plazoDto];
    const nuevoRequerimiento =
      this.requerimientoRepository.create(requerimientoDto);
    const requerimiento =
      await this.requerimientoRepository.save(nuevoRequerimiento);

    return plainToInstance(
      RequerimientoDto,
      {
        ...requerimiento,
        vencimiento: fechaVencimiento,
        version: 1,
      },
      {
        excludeExtraneousValues: true,
      },
    );
  }

  private async actualizarRequerimiento(
    requerimiento: RequerimientoDto,
    dto: RequerimientoParcialDto,
  ) {
    const nuevoRequerimiento = this.requerimientoRepository.merge(
      requerimiento as RequerimientoEntity,
      dto,
    );
    requerimiento = await this.requerimientoRepository.save(nuevoRequerimiento);
    return plainToInstance(RequerimientoDto, requerimiento, {
      excludeExtraneousValues: true,
    });
  }

  async obtenerRequerimiento(
    id: string,
    relations?: FindOptionsRelations<RequerimientoEntity>,
    lockMode?: 'pessimistic_read' | 'pessimistic_write',
  ): Promise<RequerimientoDto> {
    const findOptions: FindOneOptions<RequerimientoEntity> = {
      where: { id },
      relations: relations ?? {
        formulario: {
          columnas: true,
        },
        celdas: true,
        destinatarios: {
          respuestas: true,
        },
        adjuntos: true,
        adjuntoSolicitud: true,
        plazos: true,
      },
    };

    if (lockMode) {
      findOptions.lock = { mode: lockMode };
    }

    const requerimiento =
      await this.requerimientoRepository.findOne(findOptions);

    if (!requerimiento) {
      throw new NotFoundException('Requerimiento no encontrado');
    }

    const plazoMasReciente = requerimiento.plazos?.reduce(
      (maxPlazo, plazoActual) => {
        return plazoActual.version > maxPlazo.version ? plazoActual : maxPlazo;
      },
    );

    return plainToInstance(
      RequerimientoDto,
      {
        ...requerimiento,
        vencimiento: plazoMasReciente?.fechaVencimiento,
        version: plazoMasReciente?.version,
      },
      {
        excludeExtraneousValues: true,
      },
    );
  }

  @Transactional()
  async publicarRequerimiento(
    id: string,
    userInfo: UserInfoDto,
  ): Promise<void> {
    let requerimiento = await this.obtenerRequerimiento(id);
    this.validarRequerimiento(requerimiento);

    requerimiento = await this.actualizarRequerimiento(requerimiento, {
      publicacion: new Date(),
      estado: EstadoEnum.PUBLICADO,
    });

    await this.auditoriasService.crear({
      email: userInfo.email,
      parentId: requerimiento.id,
      parentType: TablaEnum.REQUERIMIENTO,
    });

    setImmediate(() => {
      this.procesarTareasEnSegundoPlanoParaPublicarRequerimiento(
        requerimiento,
      ).catch((error) => {
        this.logger.error(
          `Error al procesar tareas en segundo plano para publicar requerimiento ${id}`,
          error,
        );
      });
    });
  }

  private validarRequerimiento(requerimiento: RequerimientoDto): void {
    const {
      plazos,
      estado,
      referencia,
      solicitud,
      tipo,
      titulo,
      notificaciones,
      formulario,
    } = requerimiento;
    const plazoUnico = plazos[0];
    const vencimiento = plazoUnico?.fechaVencimiento;

    const hoy = new Date();

    if (!(notificaciones & NotificacionesEnum.TITULAR)) {
      throw new UnprocessableEntityException(
        'Se requiere al menos el rol de Titular',
      );
    }

    if (estado !== EstadoEnum.BORRADOR) {
      throw new UnprocessableEntityException(
        `El requerimiento no puede ser publicado porque su estado actual es '${requerimiento.estado}', y solo se puede publicar desde el estado 'BORRADOR'.`,
      );
    }

    if (!vencimiento || isNaN(new Date(vencimiento).getTime())) {
      throw new UnprocessableEntityException(
        'La fecha de vencimiento del plazo no es válida.',
      );
    }

    if (vencimiento <= hoy) {
      throw new UnprocessableEntityException(
        `El requerimiento no puede ser publicado porque la fecha de vencimiento (${vencimiento}) ya ha expirado.`,
      );
    }

    if (requerimiento.destinatarios?.length === 0) {
      throw new UnprocessableEntityException(
        'El requerimiento no puede ser publicado porque no tiene destinatarios.',
      );
    }

    if (!titulo || titulo.trim().length === 0) {
      throw new UnprocessableEntityException(
        'El requerimiento no puede ser publicado porque no tiene un título.',
      );
    }

    if (!referencia || referencia.trim().length === 0) {
      throw new UnprocessableEntityException(
        'El requerimiento no puede ser publicado porque no tiene una referencia.',
      );
    }

    if (!solicitud || solicitud.trim().length === 0) {
      throw new UnprocessableEntityException(
        'El requerimiento no puede ser publicado porque no tiene una solicitud.',
      );
    }

    if (tipo === TipoRequerimientoEnum.CON_ARCHIVOS_ADJUNTOS) {
      if (requerimiento.adjuntos?.length === 0) {
        throw new UnprocessableEntityException(
          'El requerimiento no puede ser publicado porque no tiene adjuntos.',
        );
      } else {
        for (const adjunto of requerimiento.adjuntos) {
          if (!adjunto.titulo) {
            throw new UnprocessableEntityException(
              `El requerimiento no puede ser publicado porque el adjunto ${adjunto.nombre} no tiene un título.`,
            );
          }
          if (!adjunto.orden) {
            throw new UnprocessableEntityException(
              `El requerimiento no puede ser publicado porque el adjunto ${adjunto.nombre} no tiene una orden.`,
            );
          }
          if (!adjunto.path) {
            throw new UnprocessableEntityException(
              `El requerimiento no puede ser publicado porque el adjunto ${adjunto.nombre} no tiene una ruta.`,
            );
          }
          if (!adjunto.extension) {
            throw new UnprocessableEntityException(
              `El requerimiento no puede ser publicado porque el adjunto ${adjunto.nombre} no tiene una extensión.`,
            );
          }
          if (!adjunto.nombre) {
            throw new UnprocessableEntityException(
              `El requerimiento no puede ser publicado porque el adjunto ${adjunto.nombre} no tiene un nombre.`,
            );
          }
        }
      }
    } else if (tipo === TipoRequerimientoEnum.PLAN_DE_ACCION) {
      if (!formulario) {
        throw new UnprocessableEntityException(
          'El requerimiento no puede ser publicado porque no tiene formulario.',
        );
      }
      this.validarTiposDeDatosEnCeldas(requerimiento);
    } else {
      throw new UnprocessableEntityException(
        'El tipo de requerimiento no es soportado.',
      );
    }
  }

  private validarTiposDeDatosEnCeldas(requerimiento: RequerimientoDto) {
    const { columnas } = requerimiento.formulario;
    const { celdas } = requerimiento;
    celdas.forEach((celda) => {
      const columna = columnas.find(
        (columna) => columna.numero === celda.columna,
      );

      if (!columna.respuesta) {
        this.celdasService.validarTiposDeDatos(celda, columna);
      }
    });
  }

  private async procesarTareasEnSegundoPlanoParaPublicarRequerimiento(
    requerimiento: RequerimientoDto,
  ): Promise<void> {
    const plazo = requerimiento.plazos[0];
    const todos: ToDoDto[] =
      await this.toDoService.crearToDosDeRequerimiento(requerimiento);
    await this.destinatariosService.asignarTodos(requerimiento, todos);
    const interesados = await this.interesadosService.obtenerInteresadosPorIds(
      todos.map((todo) => todo.interesadoId),
    );
    await this.enviarNotificacionesParaPublicarRequerimiento(
      interesados,
      requerimiento,
      plazo,
    );
  }

  @Transactional()
  async eliminarRequerimiento(id: string): Promise<void> {
    let requerimiento: RequerimientoDto;
    try {
      requerimiento = await this.obtenerRequerimiento(id);
    } catch (error) {
      if (error instanceof NotFoundException) {
        return;
      }
      throw error;
    }
    if (requerimiento.estado !== EstadoEnum.BORRADOR) {
      throw new UnprocessableEntityException(
        'El requerimiento no puede ser eliminado',
      );
    }
    await this.eliminarRelacionesDeRequerimiento(requerimiento);
    await this.requerimientoRepository.delete(id);
  }

  async obtenerUrl(
    id: string,
    obtenerUrlDTO: ObtenerUrlQueryDto,
  ): Promise<PresignedUrlDTO> {
    const requerimiento = await this.obtenerRequerimiento(id, {
      adjuntos: true,
      adjuntoSolicitud: true,
    });
    const bucketName = this.configService.get(
      EnvEnum.AWS_S3_BUCKET_NAME_SOLICITUDES,
    );
    if (obtenerUrlDTO.action == ActionEnum.GET) {
      let adjunto: AdjuntoDto;
      if (obtenerUrlDTO.tipo == TipoArchivoEnum.SOLICITUD) {
        if (
          requerimiento.adjuntoSolicitud &&
          requerimiento.adjuntoSolicitud.orden == obtenerUrlDTO.orden
        ) {
          adjunto = requerimiento.adjuntoSolicitud;
        }
      } else if (obtenerUrlDTO.tipo == TipoArchivoEnum.REQUERIMIENTO) {
        adjunto = requerimiento.adjuntos.find((adjunto) => {
          return adjunto.orden === obtenerUrlDTO.orden;
        });
      }
      if (!adjunto) {
        throw new NotFoundException('Adjunto no encontrado');
      }
      return this.storageService.obtenerUrlParaDescargarArchivo(
        bucketName,
        adjunto.path,
      );
    } else {
      const pathArchivo = this.generarPath(
        requerimiento,
        obtenerUrlDTO.archivo,
        obtenerUrlDTO.extension,
      );
      return this.storageService.obtenerUrlParaCargarArchivo(
        bucketName,
        pathArchivo,
      );
    }
  }

  private async enviarNotificacionesParaPublicarRequerimiento(
    interesados: InteresadoDto[],
    requerimiento: RequerimientoDto,
    plazo: PlazoDto,
  ): Promise<void> {
    if (!interesados || interesados.length === 0) return;

    const correos = this.interesadosService.obtenerCorreosDeInteresados(
      requerimiento,
      interesados,
    );

    const MAX_BLOQUE: number = this.configService.get(
      EnvEnum.NOTIFICACIONES_CANTIDAD_MAX_INTERESADOS_POR_ENVIO,
    );

    const promises = [];
    for (let i = 0; i < correos.length; i += MAX_BLOQUE) {
      const correosBloque = correos.slice(i, i + MAX_BLOQUE);
      promises.push(
        this.notificacionesService.enviarNotificacionPublicarRequerimiento(
          correosBloque,
          requerimiento,
          plazo,
        ),
      );
    }
    await Promise.all(promises);
  }

  async obtenerSugerencias(
    dto: ObtenerSugerenciasQueryDto,
    userInfo: UserInfoDto,
  ): Promise<SugerenciaDto[]> {
    this.validarObtenerSugerencias(dto, userInfo);
    const usuarioEsCoordiador = userInfo.email.endsWith('@coordinador.cl');

    const fechaInicio = new Date(dto.fechaInicio);
    const fechaFin = new Date(dto.fechaFin);

    const query = this.requerimientoRepository
      .createQueryBuilder('requerimiento')
      .select(`requerimiento.${dto.campo}`, `${dto.campo}`)
      .leftJoinAndSelect('requerimiento.plazos', 'plazos');
    if (!usuarioEsCoordiador) {
      query.leftJoinAndSelect('requerimiento.destinatarios', 'destinatario');
    }
    query.innerJoin(
      (subQuery) => {
        return subQuery
          .select('plazo.requerimiento_id', 'reqId')
          .addSelect('MAX(plazo.fecha_vencimiento)', 'maxVencimiento')
          .from(PlazoEntity, 'plazo')
          .groupBy('plazo.requerimiento_id')
          .having('MAX(plazo.fecha_vencimiento) >= :fechaInicio', {
            fechaInicio,
          })
          .andHaving('MAX(plazo.fecha_vencimiento) < :fechaFin', {
            fechaFin,
          });
      },
      'ultimoPlazo',
      'ultimoPlazo.reqId = requerimiento.id',
    );

    query.andWhere(`requerimiento.${dto.campo} LIKE :valor`, {
      valor: `%${dto.valor}%`,
    });

    if (dto.accion === AccionEnum.VISUALIZAR) {
      query.andWhere('requerimiento.estado IN (:...estados)', {
        estados: [EstadoEnum.PUBLICADO, EstadoEnum.CERRADO],
      });
    }

    if (!usuarioEsCoordiador) {
      query.andWhere('destinatario.interesado_id = :interesadoId', {
        interesadoId: dto.interesadoId,
      });
    }

    query.orderBy(`requerimiento.correlativo`, 'DESC');

    query.take(dto.limite);

    const requerimientos = await query.getRawMany();

    return plainToInstance(SugerenciaDto, requerimientos, {
      excludeExtraneousValues: true,
    });
  }

  private validarObtenerSugerencias(
    dto: ObtenerSugerenciasQueryDto,
    userInfo: UserInfoDto,
  ) {
    this.validarFechas(dto);
    const usuarioEsCoordiador = userInfo.email.endsWith('@coordinador.cl');
    if (!usuarioEsCoordiador) {
      if (!dto.interesadoId || dto.interesadoId.trim() === '') {
        throw new BadRequestException(
          'Debe proporcionar un interesado para obtener requerimientos de coordinador',
        );
      }
    }
  }

  async obtenerRequerimientos(
    dto: ObtenerRequerimientosQueryDto,
    userInfo: UserInfoDto,
  ): Promise<RequerimientoPageDto> {
    this.validarObtenerRequerimientos(dto, userInfo);
    const usuarioEsCoordiador = userInfo.email.endsWith('@coordinador.cl');

    const fechaInicio = new Date(dto.fechaInicio);
    const fechaFin = new Date(dto.fechaFin);

    const query = this.requerimientoRepository
      .createQueryBuilder('requerimiento')
      .leftJoinAndSelect('requerimiento.adjuntos', 'adjunto')
      .leftJoinAndSelect('requerimiento.adjuntoSolicitud', 'solicitudAdjunto')
      .leftJoinAndSelect('requerimiento.formulario', 'formulario')
      .leftJoinAndSelect('requerimiento.plazos', 'plazo')
      .leftJoinAndSelect('requerimiento.celdas', 'celda')
      .leftJoinAndSelect('formulario.columnas', 'columna');
    if (!usuarioEsCoordiador) {
      query.leftJoinAndSelect('requerimiento.destinatarios', 'destinatario');
    }
    query.innerJoin(
      (subQuery) => {
        return subQuery
          .select('plazo.requerimiento_id', 'reqId')
          .addSelect('MAX(plazo.fecha_vencimiento)', 'maxVencimiento')
          .from(PlazoEntity, 'plazo')
          .groupBy('plazo.requerimiento_id')
          .having('MAX(plazo.fecha_vencimiento) >= :fechaInicio', {
            fechaInicio,
          })
          .andHaving('MAX(plazo.fecha_vencimiento) < :fechaFin', {
            fechaFin,
          });
      },
      'ultimoPlazo',
      'ultimoPlazo.reqId = requerimiento.id',
    );

    if (dto.correlativo) {
      query.andWhere('requerimiento.correlativo LIKE :correlativo', {
        correlativo: `%${dto.correlativo}%`,
      });
    }

    if (dto.titulo) {
      query.andWhere('requerimiento.titulo LIKE :titulo', {
        titulo: `%${dto.titulo}%`,
      });
    }

    if (dto.estados && dto.estados.length > 0) {
      query.andWhere('requerimiento.estado IN (:...estados)', {
        estados: dto.estados,
      });
    } else if (dto.accion === AccionEnum.VISUALIZAR) {
      query.andWhere('requerimiento.estado IN (:...estados)', {
        estados: [EstadoEnum.PUBLICADO, EstadoEnum.CERRADO],
      });
    }

    if (!usuarioEsCoordiador) {
      query.andWhere('destinatario.interesado_id = :interesadoId', {
        interesadoId: dto.interesadoId,
      });
    }

    query.orderBy(`requerimiento.correlativo`, 'DESC');

    const requerimientos =
      await this.paginationService.paginate<RequerimientoDto>(query, dto);

    requerimientos.data.forEach((requerimiento) => {
      const ultimoPlazo = requerimiento.plazos?.reduce(
        (maxPlazo, plazoActual) => {
          return plazoActual.version > maxPlazo.version
            ? plazoActual
            : maxPlazo;
        },
      );
      requerimiento.vencimiento = ultimoPlazo?.fechaVencimiento;
      requerimiento.version = ultimoPlazo?.version;
    });

    if (usuarioEsCoordiador && dto.estadisticas) {
      requerimientos.data = await this.obtenerEstadisticas(requerimientos.data);
    }

    if (!usuarioEsCoordiador) {
      requerimientos.data = await this.adjuntarUltimaRespuesta(
        requerimientos.data,
      );
    }

    return requerimientos;
  }

  private async obtenerEstadisticas(
    requerimientos: RequerimientoDto[],
  ): Promise<RequerimientoDto[]> {
    const ids = requerimientos.map((r) => r.id);

    if (ids.length > 0) {
      const statsRaw = await this.requerimientoRepository
        .createQueryBuilder('r')
        .select('r.id', 'id')
        .addSelect('COUNT(d.id)', 'total')
        .addSelect('COUNT(DISTINCT resp.destinatario_id)', 'respondidos')
        .innerJoin('r.destinatarios', 'd')
        .leftJoin('respuestas', 'resp', 'resp.destinatario_id = d.id')
        .where('r.id IN (:...ids)', { ids })
        .groupBy('r.id')
        .getRawMany();

      const statsMap = new Map<string, RequerimientoDto>();

      for (const stat of statsRaw) {
        statsMap.set(String(stat.id), stat);
      }

      requerimientos.forEach((requerimiento) => {
        const stat = statsMap.get(String(requerimiento.id));

        if (stat) {
          requerimiento.total = stat.total;
          requerimiento.respondidos = stat.respondidos;
          requerimiento.pendientes = stat.total - stat.respondidos;
        } else {
          requerimiento.total = 0;
          requerimiento.respondidos = 0;
          requerimiento.pendientes = 0;
        }
      });

      return requerimientos;
    }
  }

  private async adjuntarUltimaRespuesta(
    requerimientos: RequerimientoDto[],
  ): Promise<RequerimientoDto[]> {
    const ids = requerimientos.flatMap((r) => r.destinatarios.map((d) => d.id));
    const placeholders = ids.map((_, i) => `@${i}`).join(', ');
    const query = `
        SELECT 
            d.id AS destinatario_id,
            r.id AS id,
            r.fecha AS fecha
        FROM master.requerimientos.destinatarios d
        OUTER APPLY (
            SELECT TOP 1 r.id, r.fecha
            FROM master.requerimientos.respuestas r
            WHERE r.destinatario_id = d.id
            ORDER BY r.fecha DESC
        ) r
        WHERE d.id IN (${placeholders})`;

    const resultado = await this.requerimientoRepository.query(query, ids);

    const mapRespuestas = new Map(
      resultado.map((row) => [row.destinatario_id, row]),
    );

    requerimientos.forEach((requerimiento) => {
      requerimiento.destinatarios.forEach((destinatario) => {
        const data: RespuestaDto = mapRespuestas.get(destinatario.id);

        destinatario.respuestas = data.id
          ? [
              plainToInstance(RespuestaDto, data, {
                excludeExtraneousValues: true,
              }),
            ]
          : [];
        requerimiento.respuesta = data.id ? RespuestaEnum.SI : RespuestaEnum.NO;
      });
    });

    return requerimientos;
  }

  private validarObtenerRequerimientos(
    dto: ObtenerRequerimientosQueryDto,
    userInfo: UserInfoDto,
  ): void {
    this.validarFechas(dto);
    const usuarioEsCoordiador = userInfo.email.endsWith('@coordinador.cl');
    if (usuarioEsCoordiador) {
      if (dto.accion === AccionEnum.VISUALIZAR) {
        if (dto.estados && dto.estados.length > 0) {
          for (const estado of dto.estados) {
            if (
              estado !== EstadoEnum.PUBLICADO &&
              estado !== EstadoEnum.CERRADO
            ) {
              throw new BadRequestException(
                'Solo se pueden obtener requerimientos en estados PUBLICADO o CERRADO',
              );
            }
          }
        }
      }
    } else {
      if (!dto.interesadoId || dto.interesadoId.trim() === '') {
        throw new BadRequestException(
          'Debe proporcionar un interesado para obtener requerimientos de coordinador',
        );
      }
      if (dto.estados && dto.estados.length > 0) {
        for (const estado of dto.estados) {
          if (
            estado !== EstadoEnum.PUBLICADO &&
            estado !== EstadoEnum.CERRADO
          ) {
            throw new BadRequestException(
              'Solo se pueden obtener requerimientos en estados PUBLICADO o CERRADO',
            );
          }
        }
      }
    }
  }

  private validarFechas(dto: { fechaInicio: Date; fechaFin: Date }): void {
    const fechaInicio = new Date(dto.fechaInicio);
    const fechaFin = new Date(dto.fechaFin);

    if (fechaInicio > fechaFin) {
      throw new BadRequestException(
        'La fechaInicio debe ser menor que la fechaFin.',
      );
    }

    const fechaLimite = new Date(fechaInicio);
    fechaLimite.setFullYear(fechaLimite.getFullYear() + 2);
    fechaLimite.setDate(fechaLimite.getDate() + 1);
    fechaLimite.setMilliseconds(fechaLimite.getMilliseconds() - 1);

    if (fechaFin > fechaLimite) {
      throw new BadRequestException(
        'La diferencia entre fechaInicio y fechaFin no puede ser mayor a 2 años.',
      );
    }
  }

  private crearCeldasDto(
    requerimiento: RequerimientoDto,
    requerimientoDto: RequerimientoParcialDto,
  ): CeldaDto[] {
    const { celdas } = requerimientoDto;
    return celdas?.map((celdaDto) => {
      celdaDto.requerimiento = requerimiento;
      return celdaDto;
    });
  }

  private crearAdjuntoDtos(
    requerimiento: RequerimientoDto,
    requerimientoDto: RequerimientoParcialDto,
  ): AdjuntoDto[] {
    const { adjuntos } = requerimientoDto;
    return adjuntos?.map((adjunto) => {
      adjunto.id = undefined;
      adjunto.requerimiento = requerimiento;
      adjunto.path = this.generarPath(
        requerimiento,
        adjunto.nombre,
        adjunto.extension,
      );
      return adjunto;
    });
  }

  private crearSolicitudAdjuntoDto(
    requerimiento: RequerimientoDto,
    requerimientoDto: RequerimientoParcialDto,
  ): AdjuntoDto | undefined {
    const { adjuntoSolicitud } = requerimientoDto;
    if (adjuntoSolicitud) {
      adjuntoSolicitud.id = undefined;
      adjuntoSolicitud.requerimientoSolicitudAdjunto = requerimiento;
      adjuntoSolicitud.orden = 1;
      adjuntoSolicitud.path = this.generarPath(
        requerimiento,
        requerimientoDto.adjuntoSolicitud.nombre,
        requerimientoDto.adjuntoSolicitud.extension,
      );
      return adjuntoSolicitud;
    }
  }

  private crearDestinatariosDto(
    requerimiento: RequerimientoDto,
    requerimientoDto: RequerimientoParcialDto,
  ): DestinatarioDto[] {
    const { destinatarios } = requerimientoDto;
    return destinatarios?.map((destinatario) => {
      destinatario.id = undefined;
      destinatario.requerimiento = requerimiento;
      return destinatario;
    });
  }

  private crearPlazoDto(
    requerimiento: RequerimientoDto,
    requerimientoDto: RequerimientoParcialDto,
  ): PlazoDto {
    const { plazos } = requerimiento;
    const { vencimiento } = requerimientoDto;
    if (vencimiento) {
      const plazo: PlazoDto = {
        fechaVencimiento: vencimiento,
        version: (plazos?.length ?? 0) + 1,
        requerimiento: requerimiento,
      };
      return plazo;
    }
  }

  @Transactional()
  async actualizar(
    id: string,
    requerimientoDto: RequerimientoDto,
  ): Promise<RequerimientoDto> {
    let requerimiento = await this.obtenerRequerimiento(id);

    if (requerimiento.estado !== EstadoEnum.BORRADOR) {
      throw new UnprocessableEntityException(
        'El requerimiento debe estar en estado borrador',
      );
    }

    await this.eliminarRelacionesDeRequerimiento(requerimiento);

    const destinatarios = this.crearDestinatariosDto(
      requerimiento,
      requerimientoDto,
    );
    const celdas = this.crearCeldasDto(requerimiento, requerimientoDto);
    const adjuntos = this.crearAdjuntoDtos(requerimiento, requerimientoDto);
    const adjuntoSolicitud = this.crearSolicitudAdjuntoDto(
      requerimiento,
      requerimientoDto,
    );

    Object.assign(requerimiento, {
      ...requerimientoDto,
      id: requerimiento.id,
      correlativo: requerimiento.correlativo,
      destinatarios: undefined,
      celdas: undefined,
      adjuntos: undefined,
      adjuntoSolicitud: undefined,
      plazos: undefined,
    });

    const plazo: PlazoDto = this.crearPlazoDto(requerimiento, requerimientoDto);

    requerimiento = await this.requerimientoRepository.save(requerimiento);

    if (plazo) {
      requerimiento.plazos = [await this.plazosService.crearPlazo(plazo)];
    }
    if (adjuntoSolicitud) {
      requerimiento.adjuntoSolicitud =
        await this.adjuntosService.crearAdjunto(adjuntoSolicitud);
    }
    if (requerimiento.tipo === TipoRequerimientoEnum.CON_ARCHIVOS_ADJUNTOS) {
      requerimiento.adjuntos =
        await this.adjuntosService.insertarAdjuntos(adjuntos);
    } else if (requerimiento.tipo === TipoRequerimientoEnum.PLAN_DE_ACCION) {
      requerimiento.celdas = await this.celdasService.insertarCeldas(celdas);
    }

    requerimiento.destinatarios =
      await this.destinatariosService.insertarDestinatarios(destinatarios);

    return plainToInstance(RequerimientoDto, requerimiento, {
      excludeExtraneousValues: true,
    });
  }

  private async eliminarRelacionesDeRequerimiento(
    requerimiento: RequerimientoDto,
  ): Promise<void> {
    await this.destinatariosService.eliminarDestinatariosDeRequerimiento(
      requerimiento,
    );
    await this.celdasService.eliminarCeldasDeRequerimiento(requerimiento);
    await this.adjuntosService.eliminarAdjuntosDeRequerimiento(requerimiento);
    await this.plazosService.eliminarPlazosDeRequerimiento(requerimiento);
  }

  @Transactional()
  async aplazarRequerimiento(
    id: string,
    requerimientoDto: RequerimientoParcialDto,
  ): Promise<RequerimientoDto> {
    const requerimiento = await this.obtenerRequerimiento(
      id,
      {
        plazos: true,
        destinatarios: true,
      },
      'pessimistic_write',
    );

    this.validarAplazamiento(requerimiento, requerimientoDto);

    const plazoDto: PlazoDto = this.crearPlazoDto(
      requerimiento,
      requerimientoDto,
    );
    const plazo = await this.plazosService.crearPlazo(plazoDto);

    requerimiento.plazos.push(plazo);

    setImmediate(async () => {
      this.procesarTareasEnSegundoPlanoParaAplazarRequerimiento(
        requerimiento,
        plazo,
      ).catch((error) => {
        this.logger.error(
          `Error al procesar tareas en segundo plano para aplazar requerimiento ${requerimiento.id}`,
          error,
        );
      });
    });

    return plainToInstance(
      RequerimientoDto,
      {
        ...requerimiento,
        vencimiento: plazo.fechaVencimiento,
        version: plazo.version,
      },
      {
        excludeExtraneousValues: true,
      },
    );
  }

  private validarAplazamiento(
    requerimiento: RequerimientoDto,
    requerimientoDto: RequerimientoParcialDto,
  ): void {
    if (requerimiento.estado !== EstadoEnum.PUBLICADO) {
      throw new UnprocessableEntityException(
        'El requerimiento debe estar en estado publicado',
      );
    }

    const hoy = new Date();
    const nuevaFechaVencimiento = new Date(requerimientoDto.vencimiento);

    if (
      !requerimientoDto.vencimiento ||
      isNaN(nuevaFechaVencimiento.getTime())
    ) {
      throw new UnprocessableEntityException(
        'Debe proporcionar una nueva fecha de vencimiento para el aplazamiento.',
      );
    }

    if (nuevaFechaVencimiento <= hoy) {
      throw new UnprocessableEntityException(
        'La nueva fecha de vencimiento debe ser una fecha futura',
      );
    }

    const plazoMasReciente = requerimiento.plazos?.reduce(
      (maxPlazo, plazoActual) => {
        return plazoActual.version > maxPlazo.version ? plazoActual : maxPlazo;
      },
    );

    const fechaVencimientoActual = new Date(plazoMasReciente?.fechaVencimiento);

    if (
      !plazoMasReciente?.fechaVencimiento ||
      isNaN(fechaVencimientoActual.getTime())
    ) {
      throw new UnprocessableEntityException(
        'El plazo más reciente no tiene una fecha de vencimiento definida.',
      );
    }

    if (nuevaFechaVencimiento <= fechaVencimientoActual) {
      throw new UnprocessableEntityException(
        `La nueva fecha de vencimiento debe ser posterior a la actual (${fechaVencimientoActual.toLocaleDateString()}).`,
      );
    }
  }

  private async procesarTareasEnSegundoPlanoParaAplazarRequerimiento(
    requerimiento: RequerimientoDto,
    plazo: PlazoDto,
  ): Promise<void> {
    this.toDoService.actualizarFechaDeTodos(requerimiento, plazo);
    const interesados = await this.interesadosService.obtenerInteresadosPorIds(
      requerimiento.destinatarios.map(
        (destinatario) => destinatario.interesadoId,
      ),
    );
    this.enviarNotificacionesParaAplazarRequerimiento(
      interesados,
      requerimiento,
      plazo,
    );
  }

  private async enviarNotificacionesParaAplazarRequerimiento(
    interesados: InteresadoDto[],
    requerimiento: RequerimientoDto,
    plazo: PlazoDto,
  ): Promise<void> {
    if (!interesados || interesados.length === 0) return;

    const correos = this.interesadosService.obtenerCorreosDeInteresados(
      requerimiento,
      interesados,
    );

    const MAX_BLOQUE: number = this.configService.get(
      EnvEnum.NOTIFICACIONES_CANTIDAD_MAX_INTERESADOS_POR_ENVIO,
    );

    const promises = [];
    for (let i = 0; i < correos.length; i += MAX_BLOQUE) {
      const correosBloque = correos.slice(i, i + MAX_BLOQUE);
      promises.push(
        this.notificacionesService.enviarNotificacionAplazarRequerimiento(
          correosBloque,
          requerimiento,
          plazo,
        ),
      );
    }
    await Promise.all(promises);
  }

  private async enviarNotificacionesParaRecordarResponderRequerimiento(
    destinatarios: DestinatarioDto[],
    requerimiento: RequerimientoDto,
  ): Promise<void> {
    if (!destinatarios || destinatarios.length === 0) return;

    const interesados = await this.interesadosService.obtenerInteresadosPorIds(
      destinatarios.map((destinatario) => destinatario.interesadoId),
    );

    const plazo = this.obtenerPlazoMasReciente(requerimiento.plazos);

    const correos = this.interesadosService.obtenerCorreosDeInteresados(
      requerimiento,
      interesados,
    );

    const MAX_BLOQUE: number = this.configService.get(
      EnvEnum.NOTIFICACIONES_CANTIDAD_MAX_INTERESADOS_POR_ENVIO,
    );

    const promises = [];
    for (let i = 0; i < correos.length; i += MAX_BLOQUE) {
      const correosBloque = correos.slice(i, i + MAX_BLOQUE);
      promises.push(
        this.notificacionesService.enviarNotificacionRecordarResponderRequerimiento(
          correosBloque,
          requerimiento,
          plazo,
        ),
      );
    }
    await Promise.all(promises);
  }

  private generarPath(
    requerimiento: RequerimientoDto,
    nombreArchivo: string,
    extension: string,
  ): string {
    return `requerimientos/${requerimiento.correlativo}/${nombreArchivo}.${extension}`;
  }

  @Transactional()
  async cerrarRequerimientos(): Promise<void> {
    const timeZone = this.configService.get(EnvEnum.LOCAL_TIMEZONE);
    const ahora = new Date();
    const fechaLocal = new Date(ahora.toLocaleString('en-US', { timeZone }));
    const fechaFin = new Date(fechaLocal);
    fechaFin.setHours(0, 0, 0, 0);
    const fechaInicio = new Date(fechaFin);
    fechaInicio.setDate(fechaFin.getDate() - 7);
    fechaInicio.setSeconds(fechaInicio.getSeconds() - 1);

    const ids = await this.requerimientoRepository
      .createQueryBuilder('r')
      .select('r.id')
      .leftJoin('r.plazos', 'p')
      .where('r.estado = :estado', { estado: EstadoEnum.PUBLICADO })
      .groupBy('r.id')
      .having('MAX(p.fecha_vencimiento) >= :fechaInicio')
      .andHaving('MAX(p.fecha_vencimiento) < :fechaFin')
      .setParameters({ fechaInicio, fechaFin, estado: EstadoEnum.PUBLICADO })
      .getRawMany()
      .then((rows) => rows.map((row) => row.r_id));

    if (ids.length > 0) {
      await this.requerimientoRepository
        .createQueryBuilder()
        .update(RequerimientoEntity)
        .set({ estado: EstadoEnum.CERRADO })
        .whereInIds(ids)
        .execute();
    }
  }

  async obtenerInteresados(id: string): Promise<InteresadoDto[]> {
    const requerimiento = await this.obtenerRequerimiento(id, {
      destinatarios: true,
    });
    const interesados = await this.interesadosService.obtenerInteresados();
    const interesadosMap = new Map(
      interesados.map((interesado) => [interesado.id, interesado]),
    );
    return requerimiento.destinatarios
      .map((destinatario) => interesadosMap.get(destinatario.interesadoId))
      .filter(Boolean);
  }

  async obtenerDestinatarios(
    requerimientoId: string,
    filtros: ObtenerDestinatariosDto,
  ): Promise<DestinatarioDto[]> {
    const requerimiento = await this.obtenerRequerimiento(requerimientoId, {
      plazos: true,
    });

    this.validarObtenerDestinatarios(requerimiento, filtros);

    const resultados = await this.consultarDestinatarios(
      requerimientoId,
      filtros,
    );

    return this.transformarResultadosADestinatariosDto(resultados);
  }

  private async transformarResultadosADestinatariosDto(
    resultados: DestinatarioRawData[],
  ): Promise<DestinatarioDto[]> {
    const interesadosMap =
      await this.interesadosService.obtenerInteresadosMap();
    const destinatarios: DestinatarioDto[] = resultados.map((row) => {
      const interesado = interesadosMap.get(row.interesado_id);
      return {
        id: row.id,
        interesadoId: row.interesado_id,
        todoId: row.todo_id,
        nombre: interesado?.nombreFantasia,
        rut: interesado?.rutEmpresa,
        respuestas: row.respuesta_id
          ? [
              {
                id: row.respuesta_id,
                fecha: row.fecha_respuesta,
              },
            ]
          : [],
      };
    });

    return plainToInstance(DestinatarioDto, destinatarios, {
      excludeExtraneousValues: true,
    });
  }

  private async consultarDestinatarios(
    requerimientoId: string,
    filtros: ObtenerDestinatariosDto,
  ): Promise<DestinatarioRawData[]> {
    const queryBase = this.construirQueryBaseDestinatarios(filtros);
    const parametros = this.construirParametrosQueryDestinatarios(
      requerimientoId,
      filtros,
    );

    if (filtros.interesados?.length > 0) {
      return this.consultarDestinatariosPorLotes(
        queryBase,
        filtros.interesados,
        parametros,
      );
    }

    return this.requerimientoRepository.query(queryBase, parametros);
  }

  private async consultarDestinatariosPorLotes(
    queryBase: string,
    interesados: InteresadoDto[],
    parametrosBase: ParametrosQuery[],
  ): Promise<DestinatarioRawData[]> {
    const idsInteresados = interesados.map((i) => i.id);
    const MAX_BLOQUE = this.configService.get(
      EnvEnum.DESTINATARIOS_MAX_CONCURRENTS,
    );
    const offset = parametrosBase.length;
    const promesas: Promise<DestinatarioRawData[]>[] = [];
    for (let i = 0; i < idsInteresados.length; i += MAX_BLOQUE) {
      const bloqueIds = idsInteresados.slice(i, i + MAX_BLOQUE);
      const placeholders = bloqueIds
        .map((_, index) => `@${offset + index}`)
        .join(', ');
      const query = `${queryBase} AND d.interesado_id IN (${placeholders})`;
      const parametros = [...parametrosBase, ...bloqueIds];
      promesas.push(
        this.requerimientoRepository.query<DestinatarioRawData[]>(
          query,
          parametros,
        ),
      );
    }
    const resultados = await Promise.all(promesas);
    return resultados.flat();
  }

  private construirParametrosQueryDestinatarios(
    requerimientoId: string,
    filtros: ObtenerDestinatariosDto,
  ): ParametrosQuery[] {
    const parametros: ParametrosQuery[] = [requerimientoId];
    const fechaInicio = new Date(filtros.fechaInicio);
    const fechaFin = new Date(filtros.fechaFin);
    const tieneRangoFechas =
      filtros.fechaInicio &&
      filtros.fechaFin &&
      !isNaN(fechaInicio.getTime()) &&
      !isNaN(fechaFin.getTime());
    if (tieneRangoFechas) {
      parametros.push(new Date(fechaInicio), new Date(fechaFin));
    }
    return parametros;
  }

  private construirQueryBaseDestinatarios(
    filtros: ObtenerDestinatariosDto,
  ): string {
    const partes: string[] = [
      `
        SELECT
            d.id AS id,
            d.interesado_id,
            d.todo_id,
            lp.id AS respuesta_id,
            lp.fecha AS fecha_respuesta
        FROM requerimientos.destinatarios AS d
        OUTER APPLY(
                  SELECT TOP(1) 
                r.id,
                  r.fecha
            FROM requerimientos.respuestas AS r
            WHERE r.destinatario_id = d.id
            ORDER BY r.fecha DESC
        ) AS lp
        WHERE d.requerimiento_id = @0`,
    ];

    const fechaInicio = new Date(filtros.fechaInicio);
    const fechaFin = new Date(filtros.fechaFin);
    const tieneRangoFechas =
      filtros.fechaInicio &&
      filtros.fechaFin &&
      !isNaN(fechaInicio.getTime()) &&
      !isNaN(fechaFin.getTime());

    const soloSinRespuesta =
      filtros.respuesta?.includes(RespuestaEnum.NO) &&
      filtros.respuesta?.length === 1;

    const soloConRespuesta =
      filtros.respuesta?.includes(RespuestaEnum.SI) &&
      filtros.respuesta?.length === 1;

    if (soloSinRespuesta) {
      partes.push('AND lp.id IS NULL');
    } else if (soloConRespuesta) {
      if (tieneRangoFechas) {
        partes.push('AND lp.id IS NOT NULL');
        partes.push('AND lp.fecha >= @1 AND lp.fecha <= @2');
      } else {
        partes.push('AND lp.id IS NOT NULL');
      }
    } else {
      if (tieneRangoFechas) {
        partes.push(
          'AND (lp.id IS NULL OR (lp.fecha >= @1 AND lp.fecha <= @2))',
        );
      }
    }
    return partes.join(' ');
  }

  private validarObtenerDestinatarios(
    requerimiento: RequerimientoDto,
    dto: ObtenerDestinatariosDto,
  ) {
    if (dto.fechaInicio && dto.fechaFin) {
      const fechaInicio = new Date(dto.fechaInicio);
      const fechaFin = new Date(dto.fechaFin);
      if (!isNaN(fechaInicio.getTime()) && !isNaN(fechaFin.getTime())) {
        if (fechaInicio > fechaFin) {
          throw new BadRequestException(
            'La fechaInicio debe ser menor que la fechaFin.',
          );
        }
      }
    }
  }

  async enviarRecordatorioNoRespondidos(id: string): Promise<void> {
    const requerimiento = await this.obtenerRequerimiento(id, {
      plazos: true,
    });
    if (requerimiento.estado !== EstadoEnum.PUBLICADO) {
      throw new UnprocessableEntityException(
        `El requerimiento debe estar publicado.`,
      );
    }

    const destinatarios =
      await this.destinatariosService.obtenerDestinatariosSinRespuestaDeRequerimiento(
        id,
      );

    setImmediate(() => {
      this.enviarNotificacionesParaRecordarResponderRequerimiento(
        destinatarios,
        requerimiento,
      ).catch((error) => {
        this.logger.error(
          `Error al enviar notificaciones para recordar responder requerimiento: ${error}`,
          error,
        );
      });
    });
  }

  private obtenerPlazoMasReciente(plazos: PlazoDto[]): PlazoDto {
    if (!plazos || plazos.length === 0) {
      throw new InternalServerErrorException(
        'El requerimiento no tiene plazos definidos.',
      );
    }

    return plazos.reduce((maxPlazo, plazoActual) =>
      plazoActual.version > maxPlazo.version ? plazoActual : maxPlazo,
    );
  }

  async obtenerUrlDescargaRespuestas(
    requerimientoId: string,
    destinatariosDto: DestinatariosDto,
  ): Promise<PresignedUrlDTO> {
    const requerimiento = await this.obtenerRequerimiento(requerimientoId, {});
    const interesados = await this.interesadosService.obtenerInteresadosMap();
    const lambdaFunctionName = this.configService.get(
      EnvEnum.AWS_LAMBDA_FUNCTION_NAME,
    );
    const bucketName = this.configService.get(
      EnvEnum.AWS_S3_BUCKET_NAME_RESPUESTAS,
    );
    if (
      requerimiento.estado !== EstadoEnum.PUBLICADO &&
      requerimiento.estado !== EstadoEnum.CERRADO
    ) {
      throw new UnprocessableEntityException(
        `El requerimiento debe estar en estado publicado o cerrado.`,
      );
    }

    const destinatarios =
      await this.destinatariosService.obtenerDestinatariosConSuUltimaRespuesta(
        requerimientoId,
        destinatariosDto,
      );

    const sources = destinatarios
      .map((destinatario) => {
        const interesado = interesados.get(destinatario.interesadoId);
        const respuesta = destinatario.respuestas[0];
        return respuesta.adjuntos.map((adjunto) => {
          return {
            bucket: bucketName,
            key: adjunto.path,
            archivePath: `${interesado.rutEmpresa}/${adjunto.nombre}.${adjunto.extension}`,
          };
        });
      })
      .flat();

    if (sources.length == 0) {
      return {
        url: null,
      };
    }

    const compressDto: CompressDto = {
      outputs: {
        bucket: bucketName,
        key: `descargas/respuestas-requerimiento-${requerimiento.correlativo}.zip`,
      },
      sources,
    };

    await this.lambdaService.invokeLambda<CompressDto, CompressDto>(
      lambdaFunctionName,
      compressDto,
    );

    return this.storageService.obtenerUrlParaDescargarArchivo(
      compressDto.outputs.bucket,
      compressDto.outputs.key,
    );
  }
}
