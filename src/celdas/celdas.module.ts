import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CeldaEntity } from '../requerimientos/entities/celda.entity';
import { CeldasService } from './celdas.service';
import { BooleanCeldaValidator } from './validators/boolean-celda.validator';
import { CeldaValidatorFactory } from './validators/celda-validator.factory';
import { DateCeldaValidator } from './validators/date-celda.validator';
import { NumberCeldaValidator } from './validators/number-celda.validator';
import { StringCeldaValidator } from './validators/string-celda.validator';

@Module({
  imports: [TypeOrmModule.forFeature([CeldaEntity])],
  providers: [
    CeldasService,
    CeldaValidatorFactory,
    StringCeldaValidator,
    BooleanCeldaValidator,
    NumberCeldaValidator,
    DateCeldaValidator,
  ],
  exports: [CeldasService],
})
export class CeldasModule {}
