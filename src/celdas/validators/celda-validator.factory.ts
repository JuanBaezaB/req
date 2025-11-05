import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { TipoColumnaEnum } from '../../formularios/enum/tipo-columna.enum';
import { BooleanCeldaValidator } from './boolean-celda.validator';
import { CeldaValidator } from './celda-validator.interface';
import { DateCeldaValidator } from './date-celda.validator';
import { NumberCeldaValidator } from './number-celda.validator';
import { StringCeldaValidator } from './string-celda.validator';

@Injectable()
export class CeldaValidatorFactory {
  private readonly validators: Record<TipoColumnaEnum, CeldaValidator>;

  constructor(
    readonly stringValidator: StringCeldaValidator,
    readonly booleanValidator: BooleanCeldaValidator,
    readonly numberValidator: NumberCeldaValidator,
    readonly dateValidator: DateCeldaValidator,
  ) {
    this.validators = {
      [TipoColumnaEnum.STRING]: stringValidator,
      [TipoColumnaEnum.BOOLEAN]: booleanValidator,
      [TipoColumnaEnum.NUMBER]: numberValidator,
      [TipoColumnaEnum.DATE]: dateValidator,
    };
  }

  getValidator(tipo: TipoColumnaEnum): CeldaValidator {
    const validator = this.validators[tipo];
    if (!validator) {
      throw new UnprocessableEntityException(
        `Tipo de columna no soportado: ${tipo}`,
      );
    }
    return validator;
  }
}
