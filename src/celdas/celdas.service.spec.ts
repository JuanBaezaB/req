import { UnprocessableEntityException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DestinatarioDto } from '../destinatarios/dto/destinatario.dto';
import { ColumnaDto } from '../formularios/dto/columna.dto';
import { FormularioDto } from '../formularios/dto/formulario.dto';
import { TipoColumnaEnum } from '../formularios/enum/tipo-columna.enum';
import { RequerimientoDto } from '../requerimientos/dto/requerimiento.dto';
import { CeldaEntity } from '../requerimientos/entities/celda.entity';
import { RespuestaDto } from '../respuestas/dto/respuesta.dto';
import { CeldasService } from './celdas.service';
import { CeldaDto } from './dto/celda.dto';
import { BooleanCeldaValidator } from './validators/boolean-celda.validator';
import { CeldaValidatorFactory } from './validators/celda-validator.factory';
import { DateCeldaValidator } from './validators/date-celda.validator';
import { NumberCeldaValidator } from './validators/number-celda.validator';
import { StringCeldaValidator } from './validators/string-celda.validator';

describe('CeldasService', () => {
  let service: CeldasService;
  let celdaRepository: jest.Mocked<Repository<CeldaEntity>>;

  const columnaBase = (overrides: Partial<ColumnaDto>): ColumnaDto => ({
    id: 'col-1',
    nombre: 'columna',
    numero: 1,
    tipo: TipoColumnaEnum.STRING,
    respuesta: true,
    visible: true,
    formulario: { id: 'form-1' } as FormularioDto,
    ...overrides,
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CeldasService,
        CeldaValidatorFactory,
        StringCeldaValidator,
        BooleanCeldaValidator,
        NumberCeldaValidator,
        DateCeldaValidator,
        {
          provide: getRepositoryToken(CeldaEntity),
          useValue: { insert: jest.fn(), delete: jest.fn() },
        },
      ],
    }).compile();

    service = module.get<CeldasService>(CeldasService);
    celdaRepository = module.get(getRepositoryToken(CeldaEntity));
    jest.clearAllMocks();
  });

  describe('insertarCeldas', () => {
    it('inserta celdas y retorna con ids asignados', async () => {
      const celdas: CeldaDto[] = [
        { fila: 1, columna: 1, valor: 'v1' },
        { fila: 2, columna: 1, valor: 'v2' },
      ];
      celdaRepository.insert.mockResolvedValue({
        identifiers: [{ id: 'id-1' }, { id: 'id-2' }],
        generatedMaps: [],
        raw: [],
      });

      const result = await service.insertarCeldas(celdas);

      expect(celdaRepository.insert).toHaveBeenCalledWith(celdas);
      expect(result.map((c) => c.id)).toEqual(['id-1', 'id-2']);
    });

    it('devuelve arreglo vacío cuando no hay celdas', async () => {
      const result = await service.insertarCeldas([]);

      expect(celdaRepository.insert).not.toHaveBeenCalled();
      expect(result).toEqual([]);
    });

    it('devuelve arreglo vacío cuando celdas es null', async () => {
      const result = await service.insertarCeldas(null);

      expect(celdaRepository.insert).not.toHaveBeenCalled();
      expect(result).toEqual([]);
    });
  });

  describe('eliminarCeldasDeRequerimiento', () => {
    it('elimina celdas por requerimiento', async () => {
      const requerimiento: RequerimientoDto = {
        id: 'req-id',
        titulo: 'Req',
        plazos: [],
        celdas: [],
        adjuntos: [],
      };
      await service.eliminarCeldasDeRequerimiento(requerimiento);
      expect(celdaRepository.delete).toHaveBeenCalledWith({ requerimiento });
    });
  });

  describe('eliminarCeldasDeRespuesta', () => {
    it('elimina celdas por respuesta', async () => {
      const respuesta: RespuestaDto = {
        id: 'resp-id',
        celdas: [],
        destinatario: { id: 'dest-id' } as DestinatarioDto,
      };
      await service.eliminarCeldasDeRespuesta(respuesta);
      expect(celdaRepository.delete).toHaveBeenCalledWith({ respuesta });
    });
  });

  describe('validarTiposDeDatos', () => {
    const celdaBase: CeldaDto = { fila: 1, columna: 1, valor: 'x' };

    it('lanza error si valor es falsy', () => {
      const celda: CeldaDto = { ...celdaBase, valor: '' };
      const columna: ColumnaDto = columnaBase({
        numero: 1,
        tipo: TipoColumnaEnum.STRING,
      });
      expect(() => service.validarTiposDeDatos(celda, columna)).toThrow(
        UnprocessableEntityException,
      );
    });

    it('STRING válido', () => {
      const celda: CeldaDto = { ...celdaBase, valor: 'texto' };
      const columna: ColumnaDto = columnaBase({
        numero: 2,
        tipo: TipoColumnaEnum.STRING,
      });
      expect(() => service.validarTiposDeDatos(celda, columna)).not.toThrow();
    });

    it('STRING inválido', () => {
      const celda: CeldaDto = { ...celdaBase, valor: 123 as unknown as string };
      const columna: ColumnaDto = columnaBase({
        numero: 3,
        tipo: TipoColumnaEnum.STRING,
      });
      expect(() => service.validarTiposDeDatos(celda, columna)).toThrow(
        UnprocessableEntityException,
      );
    });

    it('BOOLEAN válido', () => {
      const celda: CeldaDto = { ...celdaBase, valor: 'true' };
      const columna: ColumnaDto = columnaBase({
        numero: 4,
        tipo: TipoColumnaEnum.BOOLEAN,
      });
      expect(() => service.validarTiposDeDatos(celda, columna)).not.toThrow();
    });

    it('BOOLEAN inválido', () => {
      const celda: CeldaDto = { ...celdaBase, valor: 'yes' };
      const columna: ColumnaDto = columnaBase({
        numero: 5,
        tipo: TipoColumnaEnum.BOOLEAN,
      });
      expect(() => service.validarTiposDeDatos(celda, columna)).toThrow(
        UnprocessableEntityException,
      );
    });

    it('NUMBER válido', () => {
      const celda: CeldaDto = { ...celdaBase, valor: '123' };
      const columna: ColumnaDto = columnaBase({
        numero: 6,
        tipo: TipoColumnaEnum.NUMBER,
      });
      expect(() => service.validarTiposDeDatos(celda, columna)).not.toThrow();
    });

    it('NUMBER inválido', () => {
      const celda: CeldaDto = { ...celdaBase, valor: '12x' };
      const columna: ColumnaDto = columnaBase({
        numero: 7,
        tipo: TipoColumnaEnum.NUMBER,
      });
      expect(() => service.validarTiposDeDatos(celda, columna)).toThrow(
        UnprocessableEntityException,
      );
    });

    it('DATE válido', () => {
      const celda: CeldaDto = { ...celdaBase, valor: '2023-01-01' };
      const columna: ColumnaDto = columnaBase({
        numero: 8,
        tipo: TipoColumnaEnum.DATE,
      });
      expect(() => service.validarTiposDeDatos(celda, columna)).not.toThrow();
    });

    it('DATE inválido', () => {
      const celda: CeldaDto = { ...celdaBase, valor: '01/01/2023' };
      const columna: ColumnaDto = columnaBase({
        numero: 9,
        tipo: TipoColumnaEnum.DATE,
      });
      expect(() => service.validarTiposDeDatos(celda, columna)).toThrow(
        UnprocessableEntityException,
      );
    });

    it('Tipo no soportado', () => {
      const celda: CeldaDto = { ...celdaBase, valor: 'x' };
      const columna: ColumnaDto = columnaBase({
        numero: 10,
        tipo: 'OTRO' as unknown as TipoColumnaEnum,
      });
      expect(() => service.validarTiposDeDatos(celda, columna)).toThrow(
        UnprocessableEntityException,
      );
    });
  });
});
