import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdjuntosModule } from '../adjuntos/adjuntos.module';
import { AuditoriasModule } from '../auditorias/auditorias.module';
import { LambdaModule } from '../aws/lambda/lambda.module';
import { StorageModule } from '../aws/storage/storage.module';
import { CeldasModule } from '../celdas/celdas.module';
import { DestinatariosModule } from '../destinatarios/destinatarios.module';
import { InteresadosModule } from '../interesados/interesados.module';
import { NotificacionesModule } from '../notificaciones/notificaciones.module';
import { PaginationModule } from '../pagination/pagination.module';
import { PlazosModule } from '../plazos/plazos.module';
import { RespuestasModule } from '../respuestas/respuestas.module';
import { ToDoModule } from '../to-do/to-do.module';
import { RequerimientoEntity } from './entities/requerimiento.entity';
import { RequerimientosController } from './requerimientos.controller';
import { RequerimientosService } from './requerimientos.service';

@Module({
  imports: [
    LambdaModule,
    InteresadosModule,
    PlazosModule,
    DestinatariosModule,
    CeldasModule,
    AuditoriasModule,
    HttpModule,
    PaginationModule,
    NotificacionesModule,
    StorageModule,
    ToDoModule,
    RespuestasModule,
    AdjuntosModule,
    TypeOrmModule.forFeature([RequerimientoEntity]),
  ],
  controllers: [RequerimientosController],
  providers: [RequerimientosService],
})
export class RequerimientosModule {}
