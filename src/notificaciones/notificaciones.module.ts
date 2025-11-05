import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { AuditoriasModule } from '../auditorias/auditorias.module';
import { InteresadosModule } from '../interesados/interesados.module';
import { NotificationStrategyFactory } from './factories/notificacion.factory';
import { NotificacionesService } from './notificaciones.service';
import { AplazarRequerimientoStrategy } from './strategies/aplazar-requerimiento.strategy';
import { PublicarRequerimientoStrategy } from './strategies/publicar-requerimiento.strategy';
import { RecordarResponderRequerimientoStrategy } from './strategies/recordar-responder-requerimiento.strategy';

@Module({
  imports: [AuditoriasModule, InteresadosModule, HttpModule],
  providers: [
    NotificacionesService,
    NotificationStrategyFactory,
    AplazarRequerimientoStrategy,
    PublicarRequerimientoStrategy,
    RecordarResponderRequerimientoStrategy,
  ],
  exports: [NotificacionesService, NotificationStrategyFactory],
})
export class NotificacionesModule {}
