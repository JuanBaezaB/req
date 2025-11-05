import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CeldaDto } from '../celdas/dto/celda.dto';
import { ColumnaDto } from '../formularios/dto/columna.dto';
import { RequerimientoDto } from '../requerimientos/dto/requerimiento.dto';
import { CeldaEntity } from '../requerimientos/entities/celda.entity';
import { RespuestaDto } from '../respuestas/dto/respuesta.dto';
import { CeldaValidatorFactory } from './validators/celda-validator.factory';

@Injectable()
export class CeldasService {
  constructor(
    @InjectRepository(CeldaEntity)
    private readonly celdaRepository: Repository<CeldaEntity>,
    private readonly celdaValidatorFactory: CeldaValidatorFactory,
  ) {}

  async insertarCeldas(celdas: CeldaDto[]): Promise<CeldaDto[]> {
    if (!celdas || celdas.length === 0) return [];

    const result = await this.celdaRepository.insert(celdas);

    return result.identifiers.map((celda, index) => {
      celdas[index].id = celda.id;
      return celdas[index];
    });
  }

  async eliminarCeldasDeRequerimiento(
    requerimiento: RequerimientoDto,
  ): Promise<void> {
    await this.celdaRepository.delete({
      requerimiento: requerimiento,
    });
  }

  async eliminarCeldasDeRespuesta(respuesta: RespuestaDto): Promise<void> {
    await this.celdaRepository.delete({
      respuesta: respuesta,
    });
  }

  validarTiposDeDatos(celda: CeldaDto, columna: ColumnaDto): void {
    const { valor } = celda;
    const { tipo } = columna;

    if (!valor) {
      throw new UnprocessableEntityException(
        `La celda con valor ${valor} no es válida para la columna ${columna.numero} y fila ${celda.fila}`,
      );
    }

    const validator = this.celdaValidatorFactory.getValidator(tipo);
    validator.validate(valor, celda, columna);
  }
}
