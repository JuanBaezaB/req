import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { isBooleanString } from 'class-validator';
import { ColumnaDto } from '../../formularios/dto/columna.dto';
import { CeldaDto } from '../dto/celda.dto';
import { CeldaValidator } from './celda-validator.interface';

@Injectable()
export class BooleanCeldaValidator implements CeldaValidator {
  validate(valor: string, celda: CeldaDto, columna: ColumnaDto): void {
    if (!isBooleanString(valor)) {
      throw new UnprocessableEntityException(
        `La celda con valor "${valor}" no es válida para la columna ${columna.numero} y fila ${celda.fila}`,
      );
    }
  }
}
