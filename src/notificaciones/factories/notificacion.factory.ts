import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { TipoNotificacionEnum } from '../enum/tipo-notification.enum';
import {
  AplazarRequerimientoPayload,
  AplazarRequerimientoStrategy,
} from '../strategies/aplazar-requerimiento.strategy';
import { NotificacionStrategy } from '../strategies/notificacion-strategy';
import {
  PublicarRequerimientoPayload,
  PublicarRequerimientoStrategy,
} from '../strategies/publicar-requerimiento.strategy';
import {
  RecordarResponderRequerimientoPayload,
  RecordarResponderRequerimientoStrategy,
} from '../strategies/recordar-responder-requerimiento.strategy';

export type StrategyPayloadMap = {
  [TipoNotificacionEnum.PUBLICAR_REQUERIMIENTO]: PublicarRequerimientoPayload;
  [TipoNotificacionEnum.APLAZAR_REQUERIMIENTO]: AplazarRequerimientoPayload;
  [TipoNotificacionEnum.RECORDAR_RESPONDER_REQUERIMIENTO]: RecordarResponderRequerimientoPayload;
};

@Injectable()
export class NotificationStrategyFactory {
  private readonly strategies: {
    [K in keyof StrategyPayloadMap]: NotificacionStrategy<
      StrategyPayloadMap[K]
    >;
  };

  constructor(
    private readonly aplazarStrategy: AplazarRequerimientoStrategy,
    private readonly publicarStrategy: PublicarRequerimientoStrategy,
    private readonly recordarResponderStrategy: RecordarResponderRequerimientoStrategy,
  ) {
    this.strategies = {
      [TipoNotificacionEnum.APLAZAR_REQUERIMIENTO]: this.aplazarStrategy,
      [TipoNotificacionEnum.PUBLICAR_REQUERIMIENTO]: this.publicarStrategy,
      [TipoNotificacionEnum.RECORDAR_RESPONDER_REQUERIMIENTO]:
        this.recordarResponderStrategy,
    };
  }

  getStrategy<T extends TipoNotificacionEnum>(
    tipo: T,
  ): NotificacionStrategy<StrategyPayloadMap[T]> {
    const strategy = this.strategies[tipo];
    if (!strategy) {
      throw new UnprocessableEntityException(
        `El tipo de notificación ${tipo} no está soportado`,
      );
    }
    return strategy;
  }
}
