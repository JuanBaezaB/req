import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { plainToInstance } from 'class-transformer';
import { randomUUID } from 'crypto';
import { FindOptionsRelations, Repository } from 'typeorm';
import { Transactional } from 'typeorm-transactional';
import { AuditoriasService } from '../auditorias/auditorias.service';
import { TablaEnum } from '../auditorias/enum/tabla.enum';
import { PresignedUrlWithMetadataDTO } from '../aws/storage/dto/presigned-url-with-metadata.dto';
import { StorageService } from '../aws/storage/storage.service';
import { EnvironmentService } from '../config/environment.service';
import { EnvEnum } from '../config/types/enviroment.enum';
import { UserInfoDto } from '../guards/dtos/user-info.dto';
import { DestinatariosDto } from '../requerimientos/dto/destinatarios.dto';
import { RequerimientoDto } from '../requerimientos/dto/requerimiento.dto';
import { DestinatarioEntity } from '../requerimientos/entities/destinatario.entity';
import { RespuestaDto } from '../respuestas/dto/respuesta.dto';
import { RespuestasService } from '../respuestas/respuestas.service';
import { ToDoDto } from '../to-do/dto/to-do.dto';
import { DestinatarioDto } from './dto/destinatario.dto';

@Injectable()
export class DestinatariosService {
  constructor(
    @InjectRepository(DestinatarioEntity)
    private readonly destinatarioRepository: Repository<DestinatarioEntity>,
    private readonly configService: EnvironmentService,
    private readonly respuestasService: RespuestasService,
    private readonly storageService: StorageService,
    private readonly auditoriasService: AuditoriasService,
  ) {}

  private async insertar(
    destinatarios: DestinatarioDto[],
  ): Promise<DestinatarioDto[]> {
    if (!destinatarios || destinatarios.length === 0) return [];
    const result = await this.destinatarioRepository.insert(destinatarios);
    return result.identifiers.map((celda, index) => {
      destinatarios[index].id = celda.id;
      return destinatarios[index];
    });
  }

  async insertarDestinatarios(
    destinatariosDto: DestinatarioDto[],
  ): Promise<DestinatarioDto[]> {
    const MAX_BLOQUE = this.configService.get(
      EnvEnum.DESTINATARIOS_MAX_CONCURRENTS,
    );

    const destinatarios: DestinatarioDto[] = [];
    for (let i = 0; i < destinatariosDto?.length; i += MAX_BLOQUE) {
      const bloque = destinatariosDto.slice(i, i + MAX_BLOQUE);
      const destinatariosInsertados = await this.insertar(bloque);
      destinatariosInsertados.map(
        (destinatario) => delete destinatario.requerimiento,
      );
      destinatarios.push(...destinatariosInsertados);
    }
    return destinatarios;
  }

  async eliminarDestinatariosDeRequerimiento(
    requerimiento: RequerimientoDto,
  ): Promise<void> {
    await this.destinatarioRepository.delete({
      requerimiento: requerimiento,
    });
  }

  async obtenerDestinatario(
    id: string,
    relaciones?: FindOptionsRelations<DestinatarioEntity>,
  ): Promise<DestinatarioDto> {
    const destinatario = await this.destinatarioRepository.findOne({
      where: { id: id },
      relations: relaciones ?? {
        requerimiento: {
          plazos: true,
          celdas: true,
          adjuntos: true,
          adjuntoSolicitud: true,
          formulario: {
            columnas: true,
          },
        },
        respuestas: true,
      },
    });
    if (!destinatario) {
      throw new NotFoundException(`No se encontro destinatario con ID ${id}.`);
    }

    return destinatario;
  }

  async obtenerUltimaRespuesta(destinatarioId: string): Promise<RespuestaDto> {
    const destinatario = await this.obtenerDestinatario(destinatarioId, {
      requerimiento: {
        plazos: true,
      },
      respuestas: true,
    });
    const { respuestas, requerimiento } = destinatario;

    if (!respuestas || respuestas.length === 0) {
      throw new NotFoundException(
        `No se encontro respuestas para el destinatario con ID ${destinatarioId}.`,
      );
    }

    const plazoMasReciente = requerimiento.plazos.reduce(
      (maxPlazo, plazoActual) => {
        return plazoActual.version > maxPlazo.version ? plazoActual : maxPlazo;
      },
    );

    const fechaVencimiento = plazoMasReciente.fechaVencimiento;

    const respuestasDentroDelPlazo = respuestas.filter(
      (respuesta) => respuesta.fecha <= fechaVencimiento,
    );

    if (respuestasDentroDelPlazo.length === 0) {
      throw new NotFoundException(
        `No se encontro respuestas dentro del plazo para el destinatario con ID ${destinatarioId}.`,
      );
    }

    const ultimaRespuesta = respuestasDentroDelPlazo?.reduce(
      (ultima, actual) => (actual.fecha > ultima.fecha ? actual : ultima),
    );

    return this.respuestasService.obtenerRespuesta(ultimaRespuesta.id, {
      adjuntos: true,
      celdas: true,
      destinatario: true,
    });
  }

  @Transactional()
  async enviarRespuesta(
    id: string,
    respuestaDto: RespuestaDto,
    userInfo: UserInfoDto,
  ): Promise<RespuestaDto> {
    const destinatario = await this.obtenerDestinatario(id, {
      requerimiento: {
        plazos: true,
        formulario: {
          columnas: true,
        },
        celdas: true,
      },
    });
    const respuesta = await this.respuestasService.enviarRespuesta(
      destinatario,
      respuestaDto,
    );
    await this.auditoriasService.crear({
      email: userInfo.email,
      parentId: respuesta.id,
      parentType: TablaEnum.RESPUESTA,
    });
    return respuesta;
  }

  async obtenerUrlParaCargarArchivo() {
    const bucketName = this.configService.get(
      EnvEnum.AWS_S3_BUCKET_NAME_RESPUESTAS,
    );
    const path = this.generarPathBorrador();
    const presignedUrl = await this.storageService.obtenerUrlParaCargarArchivo(
      bucketName,
      path,
    );

    return plainToInstance(PresignedUrlWithMetadataDTO, {
      ...presignedUrl,
      path: path,
    });
  }

  private generarPathBorrador(): string {
    const uuid = randomUUID();
    return `respuestas/borrador/${uuid}`;
  }

  async asignarTodos(
    requerimiento: RequerimientoDto,
    todos: ToDoDto[],
  ): Promise<void> {
    if (!todos.length) return;

    const UUID_REGEX =
      /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

    const MAX_BLOQUE = this.configService.get(
      EnvEnum.DESTINATARIOS_MAX_CONCURRENTS,
    );
    const promesas = [];
    for (let i = 0; i < todos?.length; i += MAX_BLOQUE) {
      const bloque = todos.slice(i, i + MAX_BLOQUE);
      const values = bloque
        .filter((todo) => {
          if (!todo.interesadoId || !todo.id) {
            return false;
          }
          if (
            !UUID_REGEX.test(todo.interesadoId) ||
            !UUID_REGEX.test(todo.id)
          ) {
            throw new UnprocessableEntityException(
              `Todos los campos de interesadoId y id deben ser UUIDs.`,
            );
          }
          return true;
        })
        .map((todo) => `('${todo.interesadoId}', '${todo.id}')`)
        .join(', ');

      const query = `
            UPDATE d
            SET d.todo_id = t.todoId
            FROM requerimientos.destinatarios d
            INNER JOIN (VALUES ${values}) AS t(interesadoId, todoId)
              ON d.interesado_id = t.interesadoId
            WHERE d.requerimiento_id = @0
          `;

      promesas.push(
        this.destinatarioRepository.query(query, [requerimiento.id]),
      );
    }

    await Promise.all(promesas);
  }

  async obtenerDestinatariosSinRespuestaDeRequerimiento(
    requerimientoId: string,
  ): Promise<DestinatarioDto[]> {
    const destinatariosDto = await this.destinatarioRepository
      .createQueryBuilder('d')
      .select('d.id', 'id')
      .addSelect('d.interesado_id', 'interesadoId')
      .leftJoin('d.respuestas', 'r')
      .where('d.requerimiento_id = :requerimientoId', {
        requerimientoId: requerimientoId,
      })
      .andWhere('r.id IS NULL')
      .getRawMany();

    return destinatariosDto;
  }

  async obtenerDestinatariosConSuUltimaRespuesta(
    requerimientoId: string,
    destinatariosDto?: DestinatariosDto,
  ): Promise<DestinatarioDto[]> {
    const idsDestinatarios = destinatariosDto?.destinatarios.map(
      (destinatario) => destinatario.id,
    );
    const query = this.destinatarioRepository
      .createQueryBuilder('destinatario')
      .innerJoinAndSelect(
        'destinatario.respuestas',
        'respuesta',
        'respuesta.id = (' +
          'SELECT TOP 1 r2.id ' +
          'FROM requerimientos.respuestas r2 ' +
          'WHERE r2.destinatario_id = destinatario.id ' +
          'ORDER BY r2.fecha DESC' +
          ')',
      )
      .innerJoinAndSelect('respuesta.adjuntos', 'adjunto')
      .where('destinatario.requerimiento_id = :requerimientoId', {
        requerimientoId: requerimientoId,
      });
    if (idsDestinatarios.length > 0) {
      query.andWhere('destinatario.id IN (:...ids)', { ids: idsDestinatarios });
    }

    return query.getMany();
  }
}
