import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PlazoEntity } from '../requerimientos/entities/plazo.entity';
import { PlazosService } from './plazos.service';

@Module({
  imports: [TypeOrmModule.forFeature([PlazoEntity])],
  providers: [PlazosService],
  exports: [PlazosService],
})
export class PlazosModule {}
