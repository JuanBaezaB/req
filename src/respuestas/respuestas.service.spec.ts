import {
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { InsertResult, Repository } from 'typeorm';
import { AdjuntosService } from '../adjuntos/adjuntos.service';
import { AdjuntoDto } from '../adjuntos/dto/adjunto.dto';
import { AuditoriasService } from '../auditorias/auditorias.service';
import { LambdaService } from '../aws/lambda/lambda.service';
import { StorageService } from '../aws/storage/storage.service';
import { CeldasService } from '../celdas/celdas.service';
import { CeldaDto } from '../celdas/dto/celda.dto';
import { EnvironmentService } from '../config/environment.service';
import { DestinatarioDto } from '../destinatarios/dto/destinatario.dto';
import { ColumnaDto } from '../formularios/dto/columna.dto';
import { InteresadoDto } from '../interesados/dto/interesado.dto';
import { InteresadosService } from '../interesados/interesados.service';
import { RespuestaEntity } from '../requerimientos/entities/respuesta.entity';
import EstadoEnum from '../requerimientos/enum/estado.enum';
import TipoRequerimientoEnum from '../requerimientos/enum/tipo-requerimiento.enum';
import { ObtenerUrlQueryDto } from './dto/obtener-url-query.dto';
import { RespuestaDto } from './dto/respuesta.dto';
import { RespuestasService } from './respuestas.service';

jest.mock('typeorm-transactional', () => ({
  Transactional:
    () =>
    (_target: unknown, _propertyKey: string, descriptor: PropertyDescriptor) =>
      descriptor,
}));

describe('RespuestasService', () => {
  let service: RespuestasService;
  let repository: jest.Mocked<Repository<RespuestaEntity>>;
  let interesadosService: jest.Mocked<InteresadosService>;
  let adjuntosService: jest.Mocked<AdjuntosService>;
  let storageService: jest.Mocked<StorageService>;
  let config: jest.Mocked<EnvironmentService>;
  let celdasService: jest.Mocked<CeldasService>;
  let lambdaService: jest.Mocked<LambdaService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RespuestasService,
        {
          provide: getRepositoryToken(RespuestaEntity),
          useValue: {
            create: jest.fn(),
            save: jest.fn(),
            insert: jest.fn(),
            findOne: jest.fn(),
          },
        },
        {
          provide: InteresadosService,
          useValue: { obtenerInteresado: jest.fn() },
        },
        { provide: AdjuntosService, useValue: { insertarAdjuntos: jest.fn() } },
        {
          provide: StorageService,
          useValue: {
            obtenerUrlParaDescargarArchivo: jest.fn(),
            moverArchivo: jest.fn(),
            copiarArchivo: jest.fn(),
          },
        },
        { provide: EnvironmentService, useValue: { get: jest.fn() } },
        { provide: AuditoriasService, useValue: { crear: jest.fn() } },
        {
          provide: CeldasService,
          useValue: {
            insertarCeldas: jest.fn(),
            validarTiposDeDatos: jest.fn(),
          },
        },
        {
          provide: LambdaService,
          useValue: {
            invokeLambda: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get(RespuestasService);
    repository = module.get(getRepositoryToken(RespuestaEntity));
    interesadosService = module.get(InteresadosService);
    adjuntosService = module.get(AdjuntosService);
    storageService = module.get(StorageService);
    lambdaService = module.get(LambdaService);
    config = module.get(EnvironmentService);
    celdasService = module.get(CeldasService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('obtenerRespuesta', () => {
    it('returns dto when found', async () => {
      const entity = {
        id: 'r1',
        fecha: new Date(),
        destinatario: { interesadoId: 'i1', requerimiento: { correlativo: 1 } },
        adjuntos: [],
        celdas: [],
      } as unknown as RespuestaEntity;
      (repository.findOne as jest.Mock).mockResolvedValue(entity);
      const dto = await service.obtenerRespuesta('r1');
      expect(repository.findOne).toHaveBeenCalled();
      expect(dto).toBeInstanceOf(RespuestaDto);
      expect(dto.id).toBe('r1');
    });

    it('throws NotFound when missing', async () => {
      (repository.findOne as jest.Mock).mockResolvedValue(null);
      await expect(service.obtenerRespuesta('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('crearRespuesta', () => {
    it('creates and saves with destinatario merged', async () => {
      const destinatario = {
        interesadoId: 'i1',
        todoId: 't1',
        requerimiento: { correlativo: 9 },
      } as DestinatarioDto;
      const dto: RespuestaDto = { fecha: new Date() };
      const created = { id: 'rid' } as unknown as RespuestaDto;
      (repository.create as jest.Mock).mockReturnValue(created);
      (repository.save as jest.Mock).mockResolvedValue(created);
      const result = await service.crearRespuesta(destinatario, dto);
      expect(repository.create).toHaveBeenCalledWith({ ...dto, destinatario });
      expect(repository.save).toHaveBeenCalledWith(created);
      expect(result).toBe(created as unknown as RespuestaDto);
    });
  });

  describe('insertarRespuestas', () => {
    it('maps identifiers to inputs', async () => {
      const inputs: RespuestaDto[] = [{}, {}] as RespuestaDto[];
      const insertResult: InsertResult = {
        identifiers: [{ id: 'a' }, { id: 'b' }],
        generatedMaps: [],
        raw: [],
      };
      (repository.insert as jest.Mock).mockResolvedValue(insertResult);
      const out = await service.insertarRespuestas(inputs);
      expect(out[0].id).toBe('a');
      expect(out[1].id).toBe('b');
    });
  });

  describe('insertarCeldas', () => {
    it('adds respuesta and delegates to service', async () => {
      const respuesta = { id: 'r' } as unknown as RespuestaDto;
      const celdas: CeldaDto[] = [
        { fila: 1, columna: 1, valor: 'v1' } as CeldaDto,
        { fila: 2, columna: 2, valor: 'v2' } as CeldaDto,
      ];
      (celdasService.insertarCeldas as jest.Mock).mockResolvedValue(celdas);
      const res = await service.insertarCeldas(respuesta, celdas);
      expect(celdasService.insertarCeldas).toHaveBeenCalledWith(
        expect.arrayContaining([expect.objectContaining({ respuesta })]),
      );
      expect(res).toEqual(celdas);
    });

    it('returns [] when no celdas', async () => {
      const res = await service.insertarCeldas({ id: 'r' } as RespuestaDto, []);
      expect(res).toEqual([]);
      expect(celdasService.insertarCeldas).not.toHaveBeenCalled();
    });
  });

  describe('insertarArchivos', () => {
    it('moves borrador and copies others, then inserts', async () => {
      (config.get as jest.Mock).mockReturnValue('bucket');
      const interesado: InteresadoDto = {
        id: 'i1',
        rutEmpresa: '123',
        correoTitular: 'a@b.c',
      };
      (interesadosService.obtenerInteresado as jest.Mock).mockResolvedValue(
        interesado,
      );
      const respuesta: RespuestaDto = {
        id: 'rid',
        destinatario: {
          interesadoId: 'i1',
          requerimiento: { correlativo: 77 },
        } as DestinatarioDto,
      };
      const adjuntos: AdjuntoDto[] = [
        {
          nombre: 'a',
          extension: 'pdf',
          orden: 1,
          titulo: 't',
          path: 'x/borrador/a.pdf',
        },
        {
          nombre: 'b',
          extension: 'doc',
          orden: 2,
          titulo: 't',
          path: 'x/original/b.doc',
        },
      ];
      (adjuntosService.insertarAdjuntos as jest.Mock).mockResolvedValue(
        adjuntos,
      );

      const res = await service.insertarArchivos(respuesta, adjuntos);
      expect(storageService.moverArchivo).toHaveBeenCalledWith(
        'bucket',
        'x/borrador/a.pdf',
        'respuestas/77/123/rid/a.pdf',
      );
      expect(storageService.copiarArchivo).toHaveBeenCalledWith(
        'bucket',
        'x/original/b.doc',
        'respuestas/77/123/rid/b.doc',
      );
      expect(adjuntosService.insertarAdjuntos).toHaveBeenCalled();
      expect(res[0].path).toBe('respuestas/77/123/rid/a.pdf');
      expect(res[1].path).toBe('respuestas/77/123/rid/b.doc');
    });
  });

  describe('obtenerUrlParaDescargarArchivo', () => {
    it('returns url for matching adjunto orden', async () => {
      (config.get as jest.Mock).mockReturnValue('bucket');
      const respuesta: RespuestaDto = {
        id: 'rid',
        destinatario: { interesadoId: 'i1' } as DestinatarioDto,
        adjuntos: [{ orden: 2, path: 'p2' }] as AdjuntoDto[],
      };
      jest.spyOn(service, 'obtenerRespuesta').mockResolvedValue(respuesta);
      (
        storageService.obtenerUrlParaDescargarArchivo as jest.Mock
      ).mockResolvedValue({ url: 'signed' });
      const dto: ObtenerUrlQueryDto = { orden: 2 } as ObtenerUrlQueryDto;
      const res = await service.obtenerUrlParaDescargarArchivo('rid', dto);
      expect(service.obtenerRespuesta).toHaveBeenCalledWith('rid', {
        adjuntos: true,
        destinatario: true,
      });
      expect(
        storageService.obtenerUrlParaDescargarArchivo,
      ).toHaveBeenCalledWith('bucket', 'p2');
      expect(res).toEqual({ url: 'signed' });
    });

    it('returns null url if adjunto not found for given orden', async () => {
      (config.get as jest.Mock).mockReturnValue('bucket');
      const respuesta: RespuestaDto = {
        id: 'rid',
        destinatario: { interesadoId: 'i1' } as DestinatarioDto,
        adjuntos: [],
      };
      jest.spyOn(service, 'obtenerRespuesta').mockResolvedValue(respuesta);
      const res = await service.obtenerUrlParaDescargarArchivo('rid', {
        orden: 1,
      } as ObtenerUrlQueryDto);
      expect(res).toEqual({ url: null });
    });

    it('returns null url when no adjuntos', async () => {
      (config.get as jest.Mock).mockReturnValue('bucket');
      const respuesta: RespuestaDto = {
        id: 'rid',
        destinatario: { interesadoId: 'i1' } as DestinatarioDto,
        adjuntos: [],
      };
      jest.spyOn(service, 'obtenerRespuesta').mockResolvedValue(respuesta);
      const res = await service.obtenerUrlParaDescargarArchivo(
        'rid',
        {} as ObtenerUrlQueryDto,
      );
      expect(res).toEqual({ url: null });
    });

    it('invokes lambda and returns zip url when no orden', async () => {
      // First call to config.get -> bucket respuestas
      (config.get as jest.Mock)
        .mockReturnValueOnce('bucket-respuestas')
        // Second call to config.get -> lambda function name
        .mockReturnValueOnce('lambda-compress')
        // Third call inside building output bucket again
        .mockReturnValueOnce('bucket-respuestas');

      const respuesta: RespuestaDto = {
        id: 'rid',
        destinatario: {
          interesadoId: 'i1',
          requerimiento: { correlativo: 10 },
        } as DestinatarioDto,
        adjuntos: [
          {
            nombre: 'a',
            extension: 'pdf',
            orden: 1,
            titulo: 't',
            path: 'some/path/a.pdf',
          } as AdjuntoDto,
          {
            nombre: 'b',
            extension: 'doc',
            orden: 2,
            titulo: 't',
            path: 'some/path/b.doc',
          } as AdjuntoDto,
        ],
      };
      jest.spyOn(service, 'obtenerRespuesta').mockResolvedValue(respuesta);

      const interesado: InteresadoDto = {
        id: 'i1',
        rutEmpresa: '99999999-9',
        correoTitular: 'x@y.z',
      };
      (interesadosService.obtenerInteresado as jest.Mock).mockResolvedValue(
        interesado,
      );

      (
        storageService.obtenerUrlParaDescargarArchivo as jest.Mock
      ).mockResolvedValue({ url: 'zip-signed' });

      const res = await service.obtenerUrlParaDescargarArchivo(
        'rid',
        {} as ObtenerUrlQueryDto,
      );

      expect(lambdaService.invokeLambda).toHaveBeenCalled();
      expect(
        storageService.obtenerUrlParaDescargarArchivo,
      ).toHaveBeenCalledWith(
        'bucket-respuestas',
        `descargas/${interesado.rutEmpresa}.zip`,
      );
      expect(res).toEqual({ url: 'zip-signed' });
    });
  });

  describe('enviarRespuesta', () => {
    it('CON_ARCHIVOS_ADJUNTOS: crea y adjunta archivos', async () => {
      const destinatario = {
        interesadoId: 'i1',
        requerimiento: {
          plazos: [{ version: 1, fechaVencimiento: new Date('2999-01-01') }],
          tipo: TipoRequerimientoEnum.CON_ARCHIVOS_ADJUNTOS,
          estado: EstadoEnum.PUBLICADO,
          formulario: { columnas: [] },
        },
      } as DestinatarioDto;
      const entrada: RespuestaDto = {
        adjuntos: [
          {
            nombre: 'a',
            extension: 'pdf',
            orden: 1,
            titulo: 't',
          } as AdjuntoDto,
        ],
      } as RespuestaDto;
      const creada: RespuestaDto = { id: 'rid', destinatario } as RespuestaDto;
      jest.spyOn(service, 'crearRespuesta').mockResolvedValue(creada);
      jest.spyOn(service, 'insertarArchivos').mockResolvedValue([]);
      const out = await service.enviarRespuesta(destinatario, entrada);
      expect(service.insertarArchivos).toHaveBeenCalledWith(
        creada,
        entrada.adjuntos,
      );
      expect(out).toBeInstanceOf(RespuestaDto);
    });

    it('PLAN_DE_ACCION: valida tipos y crea celdas', async () => {
      const destinatario = {
        interesadoId: 'i1',
        requerimiento: {
          plazos: [{ version: 1, fechaVencimiento: new Date('2999-01-01') }],
          tipo: TipoRequerimientoEnum.PLAN_DE_ACCION,
          estado: EstadoEnum.PUBLICADO,
          formulario: {
            columnas: [
              {
                numero: 1,
                nombre: 'Fecha Inicio',
                respuesta: true,
              } as unknown as ColumnaDto,
              {
                numero: 2,
                nombre: 'Fecha Término',
                respuesta: true,
              } as unknown as ColumnaDto,
            ],
          },
          celdas: [{ fila: 1, columna: 1 } as CeldaDto],
        },
      } as DestinatarioDto;
      const entrada: RespuestaDto = {
        celdas: [
          { fila: 1, columna: 1, valor: '2025-01-01' } as CeldaDto,
          { fila: 1, columna: 2, valor: '2025-01-02' } as CeldaDto,
        ],
      } as RespuestaDto;
      const creada: RespuestaDto = { id: 'rid', destinatario } as RespuestaDto;
      jest.spyOn(service, 'crearRespuesta').mockResolvedValue(creada);
      jest.spyOn(service, 'insertarCeldas').mockResolvedValue([]);
      const out = await service.enviarRespuesta(destinatario, entrada);
      expect(celdasService.validarTiposDeDatos).toHaveBeenCalled();
      expect(service.insertarCeldas).toHaveBeenCalledWith(
        creada,
        entrada.celdas,
      );
      expect(out).toBeInstanceOf(RespuestaDto);
    });

    it('rejects when estado != PUBLICADO', async () => {
      const destinatario = {
        interesadoId: 'i1',
        requerimiento: {
          plazos: [{ version: 1, fechaVencimiento: new Date('2999-01-01') }],
          tipo: TipoRequerimientoEnum.CON_ARCHIVOS_ADJUNTOS,
          estado: EstadoEnum.BORRADOR,
          formulario: { columnas: [] },
        },
      } as DestinatarioDto;
      await expect(
        service.enviarRespuesta(destinatario, {} as RespuestaDto),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    });

    it('rejects when latest plazo vencido', async () => {
      const destinatario = {
        interesadoId: 'i1',
        requerimiento: {
          plazos: [
            { version: 1, fechaVencimiento: new Date('2000-01-01') },
            { version: 2, fechaVencimiento: new Date('2000-01-02') },
          ],
          tipo: TipoRequerimientoEnum.CON_ARCHIVOS_ADJUNTOS,
          estado: EstadoEnum.PUBLICADO,
          formulario: { columnas: [] },
        },
      } as DestinatarioDto;
      await expect(
        service.enviarRespuesta(destinatario, {} as RespuestaDto),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    });

    it('covers lines 58-62 - else if branch and validarRespuesta method', async () => {
      const destinatario = {
        interesadoId: 'i1',
        requerimiento: {
          plazos: [
            { version: 1, fechaVencimiento: new Date('2024-01-01') },
            { version: 2, fechaVencimiento: new Date('2024-02-01') },
            { version: 3, fechaVencimiento: new Date('2999-03-01') }, // Future date
          ],
          tipo: TipoRequerimientoEnum.PLAN_DE_ACCION,
          estado: EstadoEnum.PUBLICADO,
          formulario: {
            columnas: [
              {
                numero: 1,
                nombre: 'Fecha Inicio',
                respuesta: false,
              } as unknown as ColumnaDto,
              {
                numero: 2,
                nombre: 'Fecha Término',
                respuesta: false,
              } as unknown as ColumnaDto,
            ],
          },
          celdas: [{ fila: 1, columna: 1 } as CeldaDto],
        },
      } as DestinatarioDto;
      const entrada: RespuestaDto = {
        celdas: [
          { fila: 1, columna: 1, valor: '2025-01-01' } as CeldaDto,
          { fila: 1, columna: 2, valor: '2025-01-02' } as CeldaDto,
        ],
      } as RespuestaDto;
      const creada: RespuestaDto = { id: 'rid', destinatario } as RespuestaDto;
      jest.spyOn(service, 'crearRespuesta').mockResolvedValue(creada);
      jest.spyOn(service, 'insertarCeldas').mockResolvedValue([]);

      const out = await service.enviarRespuesta(destinatario, entrada);

      expect(service.insertarCeldas).toHaveBeenCalledWith(
        creada,
        entrada.celdas,
      );
      expect(out).toBeInstanceOf(RespuestaDto);
    });

    it('covers line 78 - reduce with multiple plazos and different versions', async () => {
      const destinatario = {
        interesadoId: 'i1',
        requerimiento: {
          plazos: [
            { version: 3, fechaVencimiento: new Date('2999-03-01') }, // Highest version
            { version: 1, fechaVencimiento: new Date('2024-01-01') },
            { version: 2, fechaVencimiento: new Date('2024-02-01') },
          ],
          tipo: TipoRequerimientoEnum.CON_ARCHIVOS_ADJUNTOS,
          estado: EstadoEnum.PUBLICADO,
          formulario: { columnas: [] },
        },
      } as DestinatarioDto;
      const entrada: RespuestaDto = {
        adjuntos: [
          {
            nombre: 'a',
            extension: 'pdf',
            orden: 1,
            titulo: 't',
          } as AdjuntoDto,
        ],
      } as RespuestaDto;
      const creada: RespuestaDto = { id: 'rid', destinatario } as RespuestaDto;
      jest.spyOn(service, 'crearRespuesta').mockResolvedValue(creada);
      jest.spyOn(service, 'insertarArchivos').mockResolvedValue([]);

      const out = await service.enviarRespuesta(destinatario, entrada);

      expect(service.insertarArchivos).toHaveBeenCalledWith(
        creada,
        entrada.adjuntos,
      );
      expect(out).toBeInstanceOf(RespuestaDto);
    });

    it('rejects when tipo de requerimiento es inválido', async () => {
      const destinatario = {
        interesadoId: 'i1',
        todoId: 't1',
        requerimiento: {
          titulo: 'T',
          plazos: [{ version: 1, fechaVencimiento: new Date('2999-01-01') }],
          tipo: 'INVALID_TYPE' as unknown as TipoRequerimientoEnum,
          estado: EstadoEnum.PUBLICADO,
          formulario: { columnas: [] },
        } as unknown as import('../requerimientos/dto/requerimiento.dto').RequerimientoDto,
      } as DestinatarioDto;
      const entrada: RespuestaDto = {} as RespuestaDto;
      await expect(
        service.enviarRespuesta(destinatario, entrada),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    });

    it('rechaza PLAN_DE_ACCION sin celdas', async () => {
      const destinatario = {
        interesadoId: 'i1',
        requerimiento: {
          plazos: [{ version: 1, fechaVencimiento: new Date('2999-01-01') }],
          tipo: TipoRequerimientoEnum.PLAN_DE_ACCION,
          estado: EstadoEnum.PUBLICADO,
          formulario: { columnas: [] },
          celdas: [{ fila: 1, columna: 1 } as CeldaDto],
        },
      } as DestinatarioDto;
      await expect(
        service.enviarRespuesta(destinatario, { celdas: [] } as RespuestaDto),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    });

    it('rechaza CON_ARCHIVOS_ADJUNTOS sin adjuntos', async () => {
      const destinatario = {
        interesadoId: 'i1',
        requerimiento: {
          plazos: [{ version: 1, fechaVencimiento: new Date('2999-01-01') }],
          tipo: TipoRequerimientoEnum.CON_ARCHIVOS_ADJUNTOS,
          estado: EstadoEnum.PUBLICADO,
          formulario: { columnas: [] },
        },
      } as DestinatarioDto;
      await expect(
        service.enviarRespuesta(destinatario, { adjuntos: [] } as RespuestaDto),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    });
  });

  describe('validarTiposDeDatosEnCeldas', () => {
    it('lanza excepción cuando cantidad de filas de respuesta < requerimiento', () => {
      const destinatario = {
        interesadoId: 'i1',
        requerimiento: {
          formulario: {
            columnas: [
              { numero: 1, respuesta: false } as ColumnaDto,
              { numero: 2, respuesta: false } as ColumnaDto,
              { numero: 3, respuesta: false } as ColumnaDto,
            ],
          },
          celdas: [
            { fila: 1, columna: 1 } as CeldaDto,
            { fila: 2, columna: 1 } as CeldaDto,
            { fila: 3, columna: 1 } as CeldaDto,
          ],
        },
      } as unknown as DestinatarioDto;

      const respuesta: RespuestaDto = {
        celdas: [
          { fila: 1, columna: 1 } as CeldaDto,
          { fila: 2, columna: 2 } as CeldaDto,
        ],
      } as RespuestaDto;

      expect(() => {
        service.validarTiposDeDatosEnCeldas(destinatario, respuesta);
      }).toThrow(UnprocessableEntityException);
    });

    it('no lanza excepción cuando cantidad de filas coincide', () => {
      const destinatario = {
        interesadoId: 'i1',
        requerimiento: {
          formulario: {
            columnas: [
              { numero: 1, respuesta: false } as ColumnaDto,
              { numero: 2, respuesta: false } as ColumnaDto,
              { numero: 3, respuesta: false } as ColumnaDto,
            ],
          },
          celdas: [
            { fila: 1, columna: 1 } as CeldaDto,
            { fila: 2, columna: 1 } as CeldaDto,
            { fila: 3, columna: 1 } as CeldaDto,
          ],
        },
      } as unknown as DestinatarioDto;

      const respuesta: RespuestaDto = {
        celdas: [
          { fila: 1, columna: 1 } as CeldaDto,
          { fila: 3, columna: 2 } as CeldaDto,
          { fila: 2, columna: 3 } as CeldaDto,
        ],
      } as RespuestaDto;

      expect(() => {
        service.validarTiposDeDatosEnCeldas(destinatario, respuesta);
      }).not.toThrow();
    });
  });

  describe('validarFormularioPlanDeAccion via enviarRespuesta', () => {
    it('no lanza con una sola fila válida (cubre rama celdasFechaFin.length <= 1)', async () => {
      const destinatario = {
        interesadoId: 'i1',
        requerimiento: {
          plazos: [{ version: 1, fechaVencimiento: new Date('2999-01-01') }],
          tipo: TipoRequerimientoEnum.PLAN_DE_ACCION,
          estado: EstadoEnum.PUBLICADO,
          formulario: {
            columnas: [
              {
                numero: 1,
                nombre: 'Fecha Inicio',
                respuesta: true,
              } as unknown as ColumnaDto,
              {
                numero: 2,
                nombre: 'Fecha Término',
                respuesta: true,
              } as unknown as ColumnaDto,
            ],
          },
          celdas: [{ fila: 1, columna: 1 } as CeldaDto],
        },
      } as DestinatarioDto;
      const creada: RespuestaDto = { id: 'rid', destinatario } as RespuestaDto;
      jest.spyOn(service, 'crearRespuesta').mockResolvedValue(creada);
      jest.spyOn(service, 'insertarCeldas').mockResolvedValue([]);
      const out = await service.enviarRespuesta(destinatario, {
        celdas: [
          { fila: 1, columna: 1, valor: '2025-01-01' } as CeldaDto,
          { fila: 1, columna: 2, valor: '2025-01-02' } as CeldaDto,
        ],
      } as RespuestaDto);
      expect(out).toBeInstanceOf(RespuestaDto);
    });
    it('lanza cuando no existen columnas de fecha', async () => {
      const destinatario = {
        interesadoId: 'i1',
        requerimiento: {
          plazos: [{ version: 1, fechaVencimiento: new Date('2999-01-01') }],
          tipo: TipoRequerimientoEnum.PLAN_DE_ACCION,
          estado: EstadoEnum.PUBLICADO,
          formulario: {
            columnas: [{ numero: 1, nombre: 'Otra', respuesta: true }],
          },
          celdas: [{ fila: 1, columna: 1 } as CeldaDto],
        },
      } as DestinatarioDto;
      await expect(
        service.enviarRespuesta(destinatario, {
          celdas: [{ fila: 1, columna: 1, valor: '2025-01-01' } as CeldaDto],
        } as RespuestaDto),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    });

    it('lanza cuando cantidad de celdas fecha inicio y fin no coincide', async () => {
      const destinatario = {
        interesadoId: 'i1',
        requerimiento: {
          plazos: [{ version: 1, fechaVencimiento: new Date('2999-01-01') }],
          tipo: TipoRequerimientoEnum.PLAN_DE_ACCION,
          estado: EstadoEnum.PUBLICADO,
          formulario: {
            columnas: [
              {
                numero: 1,
                nombre: 'Fecha Inicio',
                respuesta: true,
              } as unknown as ColumnaDto,
              {
                numero: 2,
                nombre: 'Fecha Término',
                respuesta: true,
              } as unknown as ColumnaDto,
            ],
          },
          celdas: [{ fila: 1, columna: 1 } as CeldaDto],
        },
      } as DestinatarioDto;
      await expect(
        service.enviarRespuesta(destinatario, {
          celdas: [
            { fila: 1, columna: 1, valor: '2025-01-01' } as CeldaDto,
            // Falta celda de fin correspondiente
          ],
        } as RespuestaDto),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    });

    it('lanza cuando fecha inicio > fecha fin', async () => {
      const destinatario = {
        interesadoId: 'i1',
        requerimiento: {
          plazos: [{ version: 1, fechaVencimiento: new Date('2999-01-01') }],
          tipo: TipoRequerimientoEnum.PLAN_DE_ACCION,
          estado: EstadoEnum.PUBLICADO,
          formulario: {
            columnas: [
              {
                numero: 1,
                nombre: 'Fecha Inicio',
                respuesta: true,
              } as unknown as ColumnaDto,
              {
                numero: 2,
                nombre: 'Fecha Término',
                respuesta: true,
              } as unknown as ColumnaDto,
            ],
          },
          celdas: [{ fila: 1, columna: 1 } as CeldaDto],
        },
      } as DestinatarioDto;
      await expect(
        service.enviarRespuesta(destinatario, {
          celdas: [
            { fila: 1, columna: 1, valor: '2025-02-01' } as CeldaDto,
            { fila: 1, columna: 2, valor: '2025-01-01' } as CeldaDto,
          ],
        } as RespuestaDto),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    });

    it('lanza cuando última fecha fin es menor que alguna fecha fin', async () => {
      const destinatario = {
        interesadoId: 'i1',
        requerimiento: {
          plazos: [{ version: 1, fechaVencimiento: new Date('2999-01-01') }],
          tipo: TipoRequerimientoEnum.PLAN_DE_ACCION,
          estado: EstadoEnum.PUBLICADO,
          formulario: {
            columnas: [
              {
                numero: 1,
                nombre: 'Fecha Inicio',
                respuesta: true,
              } as unknown as ColumnaDto,
              {
                numero: 2,
                nombre: 'Fecha Término',
                respuesta: true,
              } as unknown as ColumnaDto,
            ],
          },
          celdas: [
            { fila: 1, columna: 1 } as CeldaDto,
            { fila: 2, columna: 1 } as CeldaDto,
          ],
        },
      } as DestinatarioDto;
      await expect(
        service.enviarRespuesta(destinatario, {
          celdas: [
            { fila: 1, columna: 1, valor: '2025-01-01' } as CeldaDto,
            { fila: 1, columna: 2, valor: '2025-01-10' } as CeldaDto,
            { fila: 2, columna: 1, valor: '2025-01-01' } as CeldaDto,
            // Última fecha fin (fila 2) será 2025-01-02 < 2025-01-10, sin violar inicio>fin
            { fila: 2, columna: 2, valor: '2025-01-02' } as CeldaDto,
          ],
        } as RespuestaDto),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    });
  });
});
