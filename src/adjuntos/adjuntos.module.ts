import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdjuntoEntity } from '../requerimientos/entities/adjunto.entity';
import { AdjuntosService } from './adjuntos.service';

@Module({
  imports: [TypeOrmModule.forFeature([AdjuntoEntity])],
  providers: [AdjuntosService],
  exports: [AdjuntosService],
})
export class AdjuntosModule {}
