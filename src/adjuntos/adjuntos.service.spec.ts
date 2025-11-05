import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DestinatarioDto } from '../destinatarios/dto/destinatario.dto';
import { DeleteResult, InsertResult, Repository } from 'typeorm';
import { RequerimientoDto } from '../requerimientos/dto/requerimiento.dto';
import { AdjuntoEntity } from '../requerimientos/entities/adjunto.entity';
import { RespuestaDto } from '../respuestas/dto/respuesta.dto';
import { AdjuntosService } from './adjuntos.service';
import { AdjuntoDto } from './dto/adjunto.dto';

describe('AdjuntosService', () => {
  let service: AdjuntosService;
  let adjuntoRepository: Repository<AdjuntoEntity>;
  const mockAdjuntoRepository = {
    create: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
    findOne: jest.fn(),
    insert: jest.fn(),
  };

  const mockAdjunto: AdjuntoDto = {
    id: '1',
    nombre: 'test.pdf',
    titulo: 'test',
    orden: 1,
    extension: 'pdf',
    path: 'archivos/test.pdf',
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        AdjuntosService,
        {
          provide: getRepositoryToken(AdjuntoEntity),
          useValue: mockAdjuntoRepository,
        },
      ],
    }).compile();
    service = moduleRef.get<AdjuntosService>(AdjuntosService);
    adjuntoRepository = moduleRef.get<Repository<AdjuntoEntity>>(
      getRepositoryToken(AdjuntoEntity),
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('crearAdjunto', () => {
    it('should create and save an adjunto', async () => {
      jest
        .spyOn(adjuntoRepository, 'create')
        .mockReturnValue(mockAdjunto as unknown as AdjuntoEntity);
      jest
        .spyOn(adjuntoRepository, 'save')
        .mockResolvedValue(mockAdjunto as unknown as AdjuntoEntity);
      const result = await service.crearAdjunto(mockAdjunto);
      expect(result).toEqual(mockAdjunto);
    });
  });

  describe('insertarAdjuntos', () => {
    it('debería insertar un adjunto por id', async () => {
      const mockResult: Partial<InsertResult> = {
        identifiers: [{ id: '1' }],
      };
      jest
        .spyOn(adjuntoRepository, 'insert')
        .mockResolvedValue(mockResult as InsertResult);
      const result = await service.insertarAdjuntos([mockAdjunto]);
      expect(result).toEqual([{ ...mockAdjunto, id: '1' }]);
    });

    it('debería insertar múltiples adjuntos por id', async () => {
      const mockAdjunto2: AdjuntoDto = { ...mockAdjunto, id: '2' };
      const mockResult: Partial<InsertResult> = {
        identifiers: [{ id: '1' }, { id: '2' }],
      };
      jest
        .spyOn(adjuntoRepository, 'insert')
        .mockResolvedValue(mockResult as InsertResult);
      const result = await service.insertarAdjuntos([
        mockAdjunto,
        mockAdjunto2,
      ]);
      expect(result).toEqual([
        { ...mockAdjunto, id: '1' },
        { ...mockAdjunto2, id: '2' },
      ]);
    });

    it('debería retornar un array vacío si no se proporcionan adjuntos', async () => {
      const result = await service.insertarAdjuntos([]);
      expect(result).toEqual([]);
    });
  });

  describe('eliminarAdjunto', () => {
    it('debería eliminar un adjunto por id', async () => {
      const deleteSpy = jest
        .spyOn(adjuntoRepository, 'delete')
        .mockResolvedValue({} as DeleteResult);
      const adjuntoId = '123';
      await service.eliminarAdjunto(adjuntoId);
      expect(deleteSpy).toHaveBeenCalledWith({ id: adjuntoId });
    });
  });

  describe('eliminarAdjuntosDeRespuesta', () => {
    it('debería eliminar adjuntos por respuesta', async () => {
      const deleteSpy = jest
        .spyOn(adjuntoRepository, 'delete')
        .mockResolvedValue({} as DeleteResult);
      const respuesta: RespuestaDto = {
        id: 'respuesta123',
        adjuntos: [],
        celdas: [],
        destinatario: { id: 'dest123' } as DestinatarioDto,
      };
      await service.eliminarAdjuntosDeRespuesta(respuesta);
      expect(deleteSpy).toHaveBeenCalledWith({ respuesta });
    });
  });

  describe('eliminarAdjuntosDeRequerimiento', () => {
    it('debería eliminar adjuntos por requerimiento y solicitud de adjunto', async () => {
      const deleteSpy = jest
        .spyOn(adjuntoRepository, 'delete')
        .mockResolvedValue({} as DeleteResult);
      const requerimiento: RequerimientoDto = {
        id: 'req123',
        titulo: 'Req',
        plazos: [],
        celdas: [],
        adjuntos: [],
      };
      await service.eliminarAdjuntosDeRequerimiento(requerimiento);
      expect(deleteSpy).toHaveBeenCalledTimes(2);
      expect(deleteSpy).toHaveBeenNthCalledWith(1, {
        requerimiento,
      });
      expect(deleteSpy).toHaveBeenNthCalledWith(2, {
        requerimientoSolicitudAdjunto: requerimiento,
      });
    });
  });
});
