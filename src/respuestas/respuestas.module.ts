import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdjuntosModule } from '../adjuntos/adjuntos.module';
import { AuditoriasModule } from '../auditorias/auditorias.module';
import { LambdaModule } from '../aws/lambda/lambda.module';
import { StorageModule } from '../aws/storage/storage.module';
import { CeldasModule } from '../celdas/celdas.module';
import { InteresadosModule } from '../interesados/interesados.module';
import { RespuestaEntity } from '../requerimientos/entities/respuesta.entity';
import { RespuestasController } from './respuestas.controller';
import { RespuestasService } from './respuestas.service';

@Module({
  imports: [
    LambdaModule,
    CeldasModule,
    HttpModule,
    AuditoriasModule,
    StorageModule,
    AdjuntosModule,
    InteresadosModule,
    TypeOrmModule.forFeature([RespuestaEntity]),
  ],
  controllers: [RespuestasController],
  providers: [RespuestasService],
  exports: [RespuestasService],
})
export class RespuestasModule {}
