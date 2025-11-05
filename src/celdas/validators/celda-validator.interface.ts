import { ColumnaDto } from '../../formularios/dto/columna.dto';
import { CeldaDto } from '../dto/celda.dto';

export interface CeldaValidator {
  validate(valor: string, celda: CeldaDto, columna: ColumnaDto): void;
}
