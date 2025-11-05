import { EnvironmentService } from '../../config/environment.service';
import { EnvEnum } from '../../config/types/enviroment.enum';
import { NotificacionDto } from '../dto/notificacion.dto';
import { TipoNotificacionEnum } from '../enum/tipo-notification.enum';

export interface NotificationPayload {
  emails: string[];
}

export abstract class NotificacionStrategy<P extends NotificationPayload> {
  protected readonly appUuid: string;
  constructor(protected readonly configService: EnvironmentService) {
    this.appUuid = this.configService.get(EnvEnum.NOTIFICACIONES_APP_UUID);
  }

  abstract getTipo(): TipoNotificacionEnum;
  abstract buildDto(payload: P): Promise<NotificacionDto>;

  protected formatearFecha(fecha: Date): string {
    const timeZone = this.configService.get(EnvEnum.LOCAL_TIMEZONE);
    return fecha.toLocaleDateString('es-CL', {
      timeZone: timeZone,
    });
  }
}
