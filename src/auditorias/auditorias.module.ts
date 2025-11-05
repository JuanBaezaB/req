import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditoriaEntity } from '../requerimientos/entities/auditoria.entity';
import { AuditoriasService } from './auditorias.service';

@Module({
  imports: [TypeOrmModule.forFeature([AuditoriaEntity])],
  providers: [AuditoriasService],
  exports: [AuditoriasService],
})
export class AuditoriasModule {}
