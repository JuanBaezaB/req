import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditoriasModule } from '../auditorias/auditorias.module';
import { StorageModule } from '../aws/storage/storage.module';
import { DestinatarioEntity } from '../requerimientos/entities/destinatario.entity';
import { RespuestasModule } from '../respuestas/respuestas.module';
import { DestinatariosController } from './destinatarios.controller';
import { DestinatariosService } from './destinatarios.service';

@Module({
  imports: [
    AuditoriasModule,
    StorageModule,
    RespuestasModule,
    HttpModule,
    TypeOrmModule.forFeature([DestinatarioEntity]),
  ],
  providers: [DestinatariosService],
  controllers: [DestinatariosController],
  exports: [DestinatariosService],
})
export class DestinatariosModule {}
