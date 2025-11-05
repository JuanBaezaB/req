import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { AxiosError, AxiosResponse } from 'axios';
import { firstValueFrom } from 'rxjs';
import { AuditoriasService } from '../auditorias/auditorias.service';
import { TablaEnum } from '../auditorias/enum/tabla.enum';
import { EnvironmentService } from '../config/environment.service';
import { EnvEnum } from '../config/types/enviroment.enum';
import { LoggerService } from '../logger/logger.service';
import { PlazoDto } from '../plazos/dto/plazo.dto';
import { RequerimientoDto } from '../requerimientos/dto/requerimiento.dto';
import { AuthResponseDto } from './dto/auth-response.dto';
import { NotificacionDto } from './dto/notificacion.dto';
import { TipoNotificacionEnum } from './enum/tipo-notification.enum';
import { NotificationStrategyFactory } from './factories/notificacion.factory';

@Injectable()
export class NotificacionesService {
  constructor(
    private readonly httpService: HttpService,
    private readonly configService: EnvironmentService,
    private readonly logger: LoggerService,
    private readonly auditoriasService: AuditoriasService,
    private readonly notificationStrategyFactory: NotificationStrategyFactory,
  ) {}

  private async getToken() {
    const endpoint = this.configService.get(
      EnvEnum.NOTIFICACIONES_AUTH_API_URL,
    );
    const clientId = this.configService.get(EnvEnum.NOTIFICACIONES_CLIENT_ID);
    const clientSecret = this.configService.get(
      EnvEnum.NOTIFICACIONES_CLIENT_SECRET,
    );
    const grantType = this.configService.get(EnvEnum.NOTIFICACIONES_GRANT_TYPE);

    const response: AxiosResponse<AuthResponseDto> = await firstValueFrom(
      this.httpService.post(
        endpoint,
        {
          client_id: clientId,
          client_secret: clientSecret,
          grant_type: grantType,
        },
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        },
      ),
    );

    return response.data.access_token;
  }

  async enviarNotificacion(
    notificacion: NotificacionDto,
    requerimiento: RequerimientoDto,
  ): Promise<void> {
    const token = await this.getToken();
    const endpoint = this.configService.get(
      EnvEnum.NOTIFICACIONES_NOTIFICAR_API_URL,
    );
    let datosRecibidos: string;
    try {
      const response = await firstValueFrom(
        this.httpService.post(endpoint, notificacion, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }),
      );
      datosRecibidos = JSON.stringify({
        status: response.status,
        data: response.data,
      });
    } catch (error) {
      if (error instanceof AxiosError) {
        datosRecibidos = JSON.stringify({
          status: error.response?.status,
          data: error.response?.data,
        });
      } else {
        datosRecibidos = JSON.stringify({ data: error });
      }
      this.logger.error(
        `Error al enviar notificacion para el requerimiento ${requerimiento.correlativo}`,
        error,
      );
    }
    await this.auditoriasService.crear({
      datosEnviados: JSON.stringify({ data: notificacion }),
      datosRecibidos: datosRecibidos,
      email: 'requerimientos@coordinador.cl',
      parentId: requerimiento.id,
      parentType: TablaEnum.REQUERIMIENTO,
    });
  }

  async enviarNotificacionPublicarRequerimiento(
    emails: string[],
    requerimiento: RequerimientoDto,
    plazo: PlazoDto,
  ): Promise<void> {
    const strategy = this.notificationStrategyFactory.getStrategy(
      TipoNotificacionEnum.PUBLICAR_REQUERIMIENTO,
    );
    const dto = await strategy.buildDto({ emails, requerimiento, plazo });
    await this.enviarNotificacion(dto, requerimiento);
  }

  async enviarNotificacionAplazarRequerimiento(
    emails: string[],
    requerimiento: RequerimientoDto,
    plazo: PlazoDto,
  ): Promise<void> {
    const strategy = this.notificationStrategyFactory.getStrategy(
      TipoNotificacionEnum.APLAZAR_REQUERIMIENTO,
    );
    const dto = await strategy.buildDto({ emails, requerimiento, plazo });
    await this.enviarNotificacion(dto, requerimiento);
  }

  async enviarNotificacionRecordarResponderRequerimiento(
    emails: string[],
    requerimiento: RequerimientoDto,
    plazo: PlazoDto,
  ): Promise<void> {
    const strategy = this.notificationStrategyFactory.getStrategy(
      TipoNotificacionEnum.RECORDAR_RESPONDER_REQUERIMIENTO,
    );
    const dto = await strategy.buildDto({ emails, requerimiento, plazo });
    await this.enviarNotificacion(dto, requerimiento);
  }
}
