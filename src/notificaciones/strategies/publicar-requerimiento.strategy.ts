import { Injectable } from '@nestjs/common';
import { EnvironmentService } from '../../config/environment.service';
import { EnvEnum } from '../../config/types/enviroment.enum';
import { PlazoDto } from '../../plazos/dto/plazo.dto';
import { RequerimientoDto } from '../../requerimientos/dto/requerimiento.dto';
import { NotificacionDto } from '../dto/notificacion.dto';
import { SubstitutionsDto } from '../dto/substitution.dto';
import { TipoNotificacionEnum } from '../enum/tipo-notification.enum';
import {
  NotificacionStrategy,
  NotificationPayload,
} from './notificacion-strategy';

export interface PublicarRequerimientoPayload extends NotificationPayload {
  requerimiento: RequerimientoDto;
  plazo: PlazoDto;
}

@Injectable()
export class PublicarRequerimientoStrategy extends NotificacionStrategy<PublicarRequerimientoPayload> {
  constructor(configService: EnvironmentService) {
    super(configService);
  }

  getTipo(): TipoNotificacionEnum {
    return TipoNotificacionEnum.PUBLICAR_REQUERIMIENTO;
  }

  async buildDto(
    payload: PublicarRequerimientoPayload,
  ): Promise<NotificacionDto> {
    const { emails, requerimiento, plazo } = payload;
    const cantidad = emails.length;

    const templateId = this.configService.get(
      EnvEnum.NOTIFICACIONES_PUBLICAR_REQUERIMIENTO_TEMPLATE_ID,
    );
    const app_uuid = this.configService.get(EnvEnum.NOTIFICACIONES_APP_UUID);

    const asunto = this.configService
      .get(EnvEnum.NOTIFICACIONES_ASUNTO_PUBLICAR_REQUERIMIENTO)
      .replace('{numero_requerimiento}', requerimiento.correlativo.toString());

    const publicacion = this.formatearFecha(requerimiento.publicacion);
    const fechaVencimiento = plazo
      ? this.formatearFecha(new Date(plazo.fechaVencimiento))
      : '';

    const substitutions: SubstitutionsDto = {
      '-subject-': Array(cantidad).fill(asunto),
      '-numero_requerimiento-': Array(cantidad).fill(
        requerimiento.correlativo.toString(),
      ),
      '-titulo_requerimiento-': Array(cantidad).fill(requerimiento.titulo),
      '-fecha_publicacion_requerimiento-': Array(cantidad).fill(publicacion),
      ...(plazo && {
        '-fecha_vencimiento_requerimiento-':
          Array(cantidad).fill(fechaVencimiento),
      }),
    };

    return {
      emails,
      template_id: templateId,
      app_uuid,
      substitutions,
    };
  }
}
