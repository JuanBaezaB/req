import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import axiosRetry, { isNetworkError } from 'axios-retry';
import { plainToInstance } from 'class-transformer';
import { firstValueFrom } from 'rxjs';
import { EnvironmentService } from '../config/environment.service';
import { EnvEnum } from '../config/types/enviroment.enum';
import { DestinatarioDto } from '../destinatarios/dto/destinatario.dto';
import { LoggerService } from '../logger/logger.service';
import { PlazoDto } from '../plazos/dto/plazo.dto';
import { RequerimientoDto } from '../requerimientos/dto/requerimiento.dto';
import { ToDoParcialDTO } from './dto/to-do-parcial.dto';
import { ToDoDto } from './dto/to-do.dto';

@Injectable()
export class ToDoService {
  constructor(
    private readonly httpService: HttpService,
    private readonly configService: EnvironmentService,
    private readonly logger: LoggerService,
  ) {
    axiosRetry(this.httpService.axiosRef, {
      retries: this.configService.get(EnvEnum.TODO_AXIOS_RETRIES),
      retryDelay: () => this.configService.get(EnvEnum.TODO_AXIOS_DELAY),
      retryCondition: (error) => {
        // Solo reintenta si es error de red Y es una petición POST
        return (
          isNetworkError(error) &&
          error.config?.method?.toUpperCase() === 'POST'
        );
      },
    });
  }

  async actualizarTodo(id: string, todoDto: ToDoParcialDTO): Promise<ToDoDto> {
    const endpoint = this.configService
      .get(EnvEnum.TODO_UPDATE_API_URL)
      .replace('{id}', id);

    const response = await firstValueFrom(
      this.httpService.patch(endpoint, todoDto),
    );
    return plainToInstance(ToDoDto, response.data, {
      excludeExtraneousValues: true,
    });
  }

  async crearToDo(id: string, todoDto: ToDoDto): Promise<ToDoDto> {
    const endpoint = this.configService
      .get(EnvEnum.TODO_CREATE_API_URL)
      .replace('{id}', id);

    const response = await firstValueFrom(
      this.httpService.post(endpoint, todoDto),
    );

    return plainToInstance(ToDoDto, response.data, {
      excludeExtraneousValues: true,
    });
  }

  async crearToDosDeRequerimiento(
    requerimiento: RequerimientoDto,
  ): Promise<ToDoDto[]> {
    const MAX_BLOQUE: number = this.configService.get(
      EnvEnum.TODO_MAX_CONCURRENTS,
    );
    const { destinatarios } = requerimiento;
    const todos: ToDoDto[] = [];
    for (let i = 0; i < destinatarios.length; i += MAX_BLOQUE) {
      const bloque = destinatarios.slice(i, i + MAX_BLOQUE);
      const promesas: Promise<ToDoDto>[] = bloque.map(async (destinatario) => {
        const toDoDto: ToDoDto = this.crearToDoDto(requerimiento, destinatario);
        return this.crearToDo(destinatario.interesadoId, toDoDto).catch(
          (error) => {
            this.logger.error(
              `Error al crear ToDo para el destinatario ${destinatario.id}`,
              error,
            );
            return null;
          },
        );
      });
      const toDos: ToDoDto[] = await Promise.all(promesas);
      todos.push(...toDos.filter((toDo) => toDo !== null));
    }
    return todos;
  }

  private crearToDoDto(
    requerimiento: RequerimientoDto,
    destinatario: DestinatarioDto,
  ): ToDoDto {
    const plazoMasReciente =
      requerimiento.plazos?.length > 0
        ? requerimiento.plazos.reduce((maxPlazo, plazoActual) => {
            return plazoActual.version > maxPlazo.version
              ? plazoActual
              : maxPlazo;
          })
        : undefined;

    return {
      titulo: requerimiento.titulo,
      descripcion: requerimiento.referencia,
      metadata: JSON.stringify({
        metadata: {
          destinatarioId: destinatario.id,
        },
      }),
      url: `/requerimiento/detail/${requerimiento.id}`,
      interesadoId: destinatario.interesadoId,
      fecha: plazoMasReciente?.fechaVencimiento,
    };
  }

  async actualizarFechaDeTodos(
    requerimiento: RequerimientoDto,
    plazo: PlazoDto,
  ) {
    const MAX_BLOQUE: number = this.configService.get(
      EnvEnum.TODO_MAX_CONCURRENTS,
    );
    const todos: ToDoDto[] = [];

    const desintatarios = requerimiento.destinatarios.filter(
      (destinatario) => destinatario.todoId,
    );

    for (let i = 0; i < desintatarios.length; i += MAX_BLOQUE) {
      const bloque = desintatarios.slice(i, i + MAX_BLOQUE);
      const promesas: Promise<ToDoDto>[] = bloque.map(async (destinatario) => {
        return this.actualizarTodo(destinatario.todoId, {
          fecha: plazo.fechaVencimiento,
        }).catch((error) => {
          this.logger.error(
            `Error al actualizar ToDo para el destinatario ${destinatario.id}`,
            error,
          );
          return null;
        });
      });
      const toDos: ToDoDto[] = await Promise.all(promesas);
      todos.push(...toDos.filter((toDo) => toDo !== null));
    }

    return todos;
  }
}
