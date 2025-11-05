import { HttpService } from '@nestjs/axios';
import { Cache, CACHE_MANAGER } from '@nestjs/cache-manager';
import { Inject, Injectable } from '@nestjs/common';
import { AxiosResponse } from 'axios';
import axiosRetry, { isNetworkError } from 'axios-retry';
import { plainToInstance } from 'class-transformer';
import { firstValueFrom } from 'rxjs';
import { EnvironmentService } from '../config/environment.service';
import { EnvEnum } from '../config/types/enviroment.enum';
import NotificacionesEnum from '../notificaciones/enum/notificaciones.enum';
import { RequerimientoDto } from '../requerimientos/dto/requerimiento.dto';
import { InteresadoDto } from './dto/interesado.dto';

@Injectable()
export class InteresadosService {
  constructor(
    private readonly httpService: HttpService,
    private readonly configService: EnvironmentService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
  ) {
    axiosRetry(this.httpService.axiosRef, {
      retries: this.configService.get(EnvEnum.TODO_AXIOS_RETRIES),
      retryDelay: () => this.configService.get(EnvEnum.TODO_AXIOS_DELAY),
      retryCondition: (error) => {
        const method = error.config?.method?.toUpperCase();
        return method === 'GET' && isNetworkError(error);
      },
    });
  }

  async obtenerInteresado(id: string): Promise<InteresadoDto> {
    const endpoint = this.configService
      .get(EnvEnum.INTERESADOS_GET_BY_ID_API_URL)
      .replace('{id}', id);
    const response: AxiosResponse<{ interesado: InteresadoDto }> =
      await firstValueFrom(this.httpService.get(endpoint));
    return plainToInstance(InteresadoDto, response.data.interesado, {
      excludeExtraneousValues: true,
    });
  }

  async obtenerInteresados(): Promise<InteresadoDto[]> {
    const endpoint = this.configService.get(EnvEnum.INTERESADOS_API_URL);
    const cacheTTL = this.configService.get(EnvEnum.INTERESADOS_CACHE_TTL);
    const cachedValue = await this.cacheManager.get<InteresadoDto[]>(endpoint);
    if (cachedValue) {
      return cachedValue;
    }
    const response: AxiosResponse<InteresadoDto[]> = await firstValueFrom(
      this.httpService.get(endpoint),
    );

    const interesados = plainToInstance(InteresadoDto, response.data, {
      excludeExtraneousValues: true,
    });
    await this.cacheManager.set(endpoint, interesados, cacheTTL);
    return interesados;
  }

  async obtenerInteresadosMap(): Promise<Map<string, InteresadoDto>> {
    const interesados = await this.obtenerInteresados();
    return new Map(
      interesados.map((interesado) => [interesado.id, interesado]),
    );
  }

  async obtenerInteresadosPorIds(ids: string[]): Promise<InteresadoDto[]> {
    const MAX_BLOQUE: number = this.configService.get(
      EnvEnum.INTERESADOS_MAX_CONCURRENTS,
    );
    const interesados: InteresadoDto[] = [];
    for (let i = 0; i < ids.length; i += MAX_BLOQUE) {
      const bloque = ids.slice(i, i + MAX_BLOQUE);
      const promesasInteresados: Promise<InteresadoDto>[] = bloque.map(
        async (id) => {
          return this.obtenerInteresado(id).catch(() => null);
        },
      );
      const resultadosBloque = await Promise.all(promesasInteresados);
      interesados.push(...resultadosBloque.filter(Boolean));
    }
    return interesados;
  }

  obtenerCorreosDeInteresados(
    requerimiento: RequerimientoDto,
    interesados: InteresadoDto[],
  ): string[] {
    const { notificaciones } = requerimiento;
    const correos: string[] = [];

    interesados.forEach((interesado) => {
      if (notificaciones & NotificacionesEnum.TITULAR) {
        correos.push(interesado.correoTitular);
      }
      if (notificaciones & NotificacionesEnum.SUPLENTE) {
        correos.push(interesado.correoSuplente);
      }
      if (notificaciones & NotificacionesEnum.FACTURACION) {
        correos.push(interesado.correoFacturacion);
      }
      if (notificaciones & NotificacionesEnum.GERENTE_GENERAL) {
        correos.push(interesado.correoGerente);
      }
    });

    return correos.filter((correo) => correo != null && correo.trim() !== '');
  }
}
