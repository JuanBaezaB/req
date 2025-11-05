import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ColumnaEntity } from '../requerimientos/entities/columna.entity';
import { FormularioEntity } from '../requerimientos/entities/formulario.entity';
import { FormulariosController } from './formularios.controller';
import { FormulariosService } from './formularios.service';

@Module({
  controllers: [FormulariosController],
  imports: [TypeOrmModule.forFeature([FormularioEntity, ColumnaEntity])],
  providers: [FormulariosService],
})
export class FormulariosModule {}
