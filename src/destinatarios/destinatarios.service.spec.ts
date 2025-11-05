jest.mock('typeorm-transactional', () => ({
  Transactional:
    () =>
    (_target: unknown, _propertyKey: string, descriptor: PropertyDescriptor) =>
      descriptor,
  initializeTransactionalContext: jest.fn(),
  addTransactionalDataSources: jest.fn(),
}));

import {
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as crypto from 'crypto';
import { DeleteResult, InsertResult, Repository } from 'typeorm';
import { AuditoriasService } from '../auditorias/auditorias.service';
import { TablaEnum } from '../auditorias/enum/tabla.enum';
import { StorageService } from '../aws/storage/storage.service';
import { EnvironmentService } from '../config/environment.service';
import { EnvEnum } from '../config/types/enviroment.enum';
import { Environment } from '../config/types/environment.type';
import { UserInfoDto } from '../guards/dtos/user-info.dto';
import { PlazoDto } from '../plazos/dto/plazo.dto';
import { DestinatariosDto } from '../requerimientos/dto/destinatarios.dto';
import { RequerimientoDto } from '../requerimientos/dto/requerimiento.dto';
import { DestinatarioEntity } from '../requerimientos/entities/destinatario.entity';
import { RespuestaDto } from '../respuestas/dto/respuesta.dto';
import { RespuestasService } from '../respuestas/respuestas.service';
import { DestinatariosService } from './destinatarios.service';
import { DestinatarioDto } from './dto/destinatario.dto';

describe('DestinatariosService', () => {
  let service: DestinatariosService;

  type RepoInsertArg = Parameters<Repository<DestinatarioEntity>['insert']>[0];
  type RepoDeleteArg = Parameters<Repository<DestinatarioEntity>['delete']>[0];
  type RepoFindOneArg = Parameters<
    Repository<DestinatarioEntity>['findOne']
  >[0];

  let repository: Pick<
    Repository<DestinatarioEntity>,
    'insert' | 'delete' | 'findOne' | 'query'
  >;
  let respuestasService: Pick<
    RespuestasService,
    'enviarRespuesta' | 'obtenerRespuesta'
  >;
  let storageService: Pick<StorageService, 'obtenerUrlParaCargarArchivo'>;
  let auditoriasService: Pick<AuditoriasService, 'crear'>;

  beforeEach(async () => {
    const repositoryMock: Pick<
      Repository<DestinatarioEntity>,
      'insert' | 'delete' | 'findOne' | 'query'
    > = {
      insert: jest.fn<Promise<InsertResult>, [RepoInsertArg]>(),
      delete: jest.fn<Promise<DeleteResult>, [RepoDeleteArg]>(),
      findOne: jest.fn<Promise<DestinatarioEntity | null>, [RepoFindOneArg]>(),
      query: jest.fn() as unknown as Repository<DestinatarioEntity>['query'],
    };

    const getMock = jest.fn(<T extends keyof Environment>(key: T) => {
      switch (key) {
        case EnvEnum.DESTINATARIOS_MAX_CONCURRENTS:
          return 2 as unknown as number;
        case EnvEnum.AWS_S3_BUCKET_NAME_RESPUESTAS:
          return 'bucket-respuestas' as unknown as string;
        default:
          throw new Error(`Unexpected env key ${key as unknown as string}`);
      }
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DestinatariosService,
        {
          provide: getRepositoryToken(DestinatarioEntity),
          useValue: repositoryMock,
        },
        {
          provide: EnvironmentService,
          useValue: { get: getMock as unknown as EnvironmentService['get'] },
        },
        {
          provide: RespuestasService,
          useValue: {
            enviarRespuesta: jest.fn<
              Promise<RespuestaDto>,
              [DestinatarioDto, RespuestaDto]
            >(),
            obtenerRespuesta: jest.fn<
              Promise<RespuestaDto>,
              [string, unknown]
            >(),
          },
        },
        {
          provide: StorageService,
          useValue: {
            obtenerUrlParaCargarArchivo: jest.fn<
              Promise<{ url: string; method: string }>,
              [string, string]
            >(),
          },
        },
        {
          provide: AuditoriasService,
          useValue: { crear: jest.fn() },
        },
      ],
    }).compile();

    service = module.get(DestinatariosService);
    repository = module.get(getRepositoryToken(DestinatarioEntity));
    respuestasService = module.get(RespuestasService);
    storageService = module.get(StorageService);
    auditoriasService = module.get(AuditoriasService);
  });

  // no-op

  describe('insertarDestinatarios', () => {
    it('returns empty array when input is null, undefined or empty', async () => {
      await expect(
        service.insertarDestinatarios(
          undefined as unknown as DestinatarioDto[],
        ),
      ).resolves.toEqual([]);
      await expect(
        service.insertarDestinatarios(null as unknown as DestinatarioDto[]),
      ).resolves.toEqual([]);
      await expect(service.insertarDestinatarios([])).resolves.toEqual([]);
      expect(repository.insert).not.toHaveBeenCalled();
    });

    it('inserts in chunks and returns ids, removing requerimiento', async () => {
      const requerimiento: RequerimientoDto = {
        titulo: 't',
        plazos: [],
      } as RequerimientoDto;
      const input: DestinatarioDto[] = [
        {
          interesadoId: 'i1',
          todoId: 't1',
          requerimiento: { ...requerimiento },
        },
        {
          interesadoId: 'i2',
          todoId: 't2',
          requerimiento: { ...requerimiento },
        },
        {
          interesadoId: 'i3',
          todoId: 't3',
          requerimiento: { ...requerimiento },
        },
      ];

      (repository.insert as jest.Mock).mockImplementation(
        async (items: RepoInsertArg) => {
          const arr = Array.isArray(items) ? items : [items];
          const identifiers = (arr as DestinatarioDto[]).map((_, idx) => ({
            id: `id-${arr.length}-${idx}`,
          }));
          return { identifiers, generatedMaps: [], raw: [] } as InsertResult;
        },
      );

      const result = await service.insertarDestinatarios(input);

      expect(repository.insert).toHaveBeenCalledTimes(2);
      expect(result).toHaveLength(3);
      result.forEach((d) => {
        expect(d.id).toMatch(/^id-/);
        expect(d.requerimiento).toBeUndefined();
      });
    });
  });

  describe('eliminarDestinatariosDeRequerimiento', () => {
    it('calls repository.delete with requerimiento filter', async () => {
      const req: RequerimientoDto = {
        titulo: 'R',
        plazos: [],
      } as RequerimientoDto;
      (repository.delete as jest.Mock).mockResolvedValue({} as DeleteResult);
      await service.eliminarDestinatariosDeRequerimiento(req);
      expect(repository.delete).toHaveBeenCalledWith({ requerimiento: req });
    });
  });

  describe('obtenerDestinatario', () => {
    it('returns destinatario when found', async () => {
      const entity = { id: 'abc' } as unknown as DestinatarioEntity;
      (repository.findOne as jest.Mock).mockResolvedValue(entity);
      const result = await service.obtenerDestinatario('abc');
      expect(result).toBe(entity);
      expect(repository.findOne).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'abc' } }),
      );
    });

    it('throws NotFoundException when not found', async () => {
      (repository.findOne as jest.Mock).mockResolvedValue(null);
      await expect(
        service.obtenerDestinatario('missing'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('uses custom relations when provided', async () => {
      const entity = { id: 'abc' } as unknown as DestinatarioEntity;
      (repository.findOne as jest.Mock).mockResolvedValue(entity);
      const customRelations = { requerimiento: true };

      const result = await service.obtenerDestinatario('abc', customRelations);

      expect(result).toBe(entity);
      expect(repository.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'abc' },
          relations: customRelations,
        }),
      );
    });
  });

  describe('obtenerUltimaRespuesta', () => {
    it('returns latest respuesta within latest plazo vencimiento', async () => {
      const plazo1 = {
        version: 1,
        fechaVencimiento: new Date('2024-01-31'),
      } as PlazoDto;
      const plazo2 = {
        version: 2,
        fechaVencimiento: new Date('2024-02-15'),
      } as PlazoDto;
      const respuestas: RespuestaDto[] = [
        { id: 'r1', fecha: new Date('2024-02-01') },
        { id: 'r2', fecha: new Date('2024-02-10') },
        { id: 'r3', fecha: new Date('2024-02-20') },
      ];
      const destinatario = {
        id: 'd1',
        requerimiento: { plazos: [plazo1, plazo2] },
        respuestas,
      } as unknown as DestinatarioEntity;
      (repository.findOne as jest.Mock).mockResolvedValue(destinatario);

      (respuestasService.obtenerRespuesta as jest.Mock).mockResolvedValue({
        id: 'r2',
      } as RespuestaDto);

      const result = await service.obtenerUltimaRespuesta('d1');
      expect(respuestasService.obtenerRespuesta).toHaveBeenCalledWith('r2', {
        adjuntos: true,
        celdas: true,
        destinatario: true,
      });
      expect(result.id).toBe('r2');
    });

    it('throws when no respuestas', async () => {
      const destinatario = {
        id: 'd2',
        requerimiento: {
          plazos: [{ version: 1, fechaVencimiento: new Date('2024-01-01') }],
        },
        respuestas: [],
      } as unknown as DestinatarioEntity;
      (repository.findOne as jest.Mock).mockResolvedValue(destinatario);
      await expect(service.obtenerUltimaRespuesta('d2')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('throws when no respuestas within plazo', async () => {
      const destinatario = {
        id: 'd3',
        requerimiento: {
          plazos: [{ version: 2, fechaVencimiento: new Date('2024-01-10') }],
        },
        respuestas: [{ id: 'r1', fecha: new Date('2024-01-20') }],
      } as unknown as DestinatarioEntity;
      (repository.findOne as jest.Mock).mockResolvedValue(destinatario);
      await expect(service.obtenerUltimaRespuesta('d3')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('enviarRespuesta', () => {
    it('calls respuestasService.enviarRespuesta with destinatario and dto', async () => {
      const destinatario = { id: 'd1' } as unknown as DestinatarioEntity;
      (repository.findOne as jest.Mock).mockResolvedValue(destinatario);
      const dto: RespuestaDto = { id: 'r1' };
      const returned: RespuestaDto = { id: 'r1', fecha: new Date() };
      (respuestasService.enviarRespuesta as jest.Mock).mockResolvedValue(
        returned,
      );

      const userInfo: UserInfoDto = {
        email: 'tester@example.com',
      } as UserInfoDto;
      const result = await service.enviarRespuesta('d1', dto, userInfo);

      expect(respuestasService.enviarRespuesta).toHaveBeenCalledWith(
        destinatario,
        dto,
      );
      expect(result).toBe(returned);
      expect(auditoriasService.crear).toHaveBeenCalledWith({
        email: userInfo.email,
        parentId: returned.id,
        parentType: TablaEnum.RESPUESTA,
      });
    });
  });

  describe('obtenerUrlParaCargarArchivo', () => {
    it('generates path with UUID and calls storageService', async () => {
      jest
        .spyOn(
          service as unknown as { generarPathBorrador: () => string },
          'generarPathBorrador',
        )
        .mockReturnValue('respuestas/borrador/mocked-uuid-12345');
      const presigned = { url: 'https://s3/presigned', method: 'PUT' };
      (
        storageService.obtenerUrlParaCargarArchivo as jest.Mock
      ).mockResolvedValue(presigned);

      const result = await service.obtenerUrlParaCargarArchivo();

      expect(storageService.obtenerUrlParaCargarArchivo).toHaveBeenCalledWith(
        'bucket-respuestas',
        'respuestas/borrador/mocked-uuid-12345',
      );
      expect(result).toEqual(
        expect.objectContaining({
          url: 'https://s3/presigned',
          method: 'PUT',
          path: 'respuestas/borrador/mocked-uuid-12345',
        }),
      );
    });

    it('covers generarPathBorrador using crypto.randomUUID (lines 189-190)', async () => {
      const randomSpy = jest
        .spyOn(crypto, 'randomUUID')
        .mockReturnValue('00000000-0000-0000-0000-000000000000');
      const presigned = { url: 'https://s3/presigned2', method: 'PUT' };
      (
        storageService.obtenerUrlParaCargarArchivo as jest.Mock
      ).mockResolvedValue(presigned);

      const result = await service.obtenerUrlParaCargarArchivo();

      expect(result.path).toBe(
        'respuestas/borrador/00000000-0000-0000-0000-000000000000',
      );
      expect(storageService.obtenerUrlParaCargarArchivo).toHaveBeenCalledWith(
        'bucket-respuestas',
        'respuestas/borrador/00000000-0000-0000-0000-000000000000',
      );
      randomSpy.mockRestore();
    });
  });

  describe('asignarTodos', () => {
    it('returns early when empty todos', async () => {
      const req: RequerimientoDto = { id: 'req-1' } as RequerimientoDto;
      await service.asignarTodos(req, []);
      expect(repository.query).not.toHaveBeenCalled();
    });

    it('updates in chunks based on MAX_BLOQUE', async () => {
      (repository.query as unknown as jest.Mock).mockResolvedValue(undefined);
      const req: RequerimientoDto = { id: 'req-2' } as RequerimientoDto;
      const todos = [
        {
          interesadoId: '11111111-1111-1111-1111-111111111111',
          id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        },
        {
          interesadoId: '22222222-2222-2222-2222-222222222222',
          id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
        },
        {
          interesadoId: '33333333-3333-3333-3333-333333333333',
          id: 'cccccccc-cccc-cccc-cccc-cccccccccccc',
        },
      ] as unknown as Parameters<DestinatariosService['asignarTodos']>[1];

      await service.asignarTodos(req, todos);

      // MAX_BLOQUE = 2, so should perform 2 queries
      expect(repository.query).toHaveBeenCalledTimes(2);
      for (const call of (repository.query as unknown as jest.Mock).mock
        .calls) {
        expect(typeof call[0]).toBe('string');
        expect(call[1]).toEqual([req.id]);
      }
    });

    it('filters out todos with missing interesadoId or id', async () => {
      (repository.query as unknown as jest.Mock).mockResolvedValue(undefined);
      const req: RequerimientoDto = { id: 'req-3' } as RequerimientoDto;
      const todos = [
        {
          interesadoId: '11111111-1111-1111-1111-111111111111',
          id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        },
        {
          interesadoId: null, // missing interesadoId
          id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
        },
        {
          interesadoId: '33333333-3333-3333-3333-333333333333',
          id: null, // missing id
        },
        {
          interesadoId: '44444444-4444-4444-4444-444444444444',
          id: 'dddddddd-dddd-dddd-dddd-dddddddddddd',
        },
      ] as unknown as Parameters<DestinatariosService['asignarTodos']>[1];

      await service.asignarTodos(req, todos);

      // Should call twice because it processes 4 todos in 2 blocks of 2 (MAX_BLOQUE = 2)
      // Even though only 2 are valid, it still processes each block
      expect(repository.query).toHaveBeenCalledTimes(2);
      // Check first call (first block with first valid todo)
      const call1 = (repository.query as unknown as jest.Mock).mock.calls[0];
      expect(typeof call1[0]).toBe('string');
      expect(call1[1]).toEqual([req.id]);
      expect(call1[0]).toContain('11111111-1111-1111-1111-111111111111');
      expect(call1[0]).not.toContain('44444444-4444-4444-4444-444444444444');

      // Check second call (second block with second valid todo)
      const call2 = (repository.query as unknown as jest.Mock).mock.calls[1];
      expect(typeof call2[0]).toBe('string');
      expect(call2[1]).toEqual([req.id]);
      expect(call2[0]).toContain('44444444-4444-4444-4444-444444444444');
      expect(call2[0]).not.toContain('11111111-1111-1111-1111-111111111111');
    });

    it('throws UnprocessableEntityException when interesadoId is not a valid UUID', async () => {
      const req: RequerimientoDto = { id: 'req-4' } as RequerimientoDto;
      const todos = [
        {
          interesadoId: 'invalid-uuid', // invalid UUID
          id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        },
      ] as unknown as Parameters<DestinatariosService['asignarTodos']>[1];

      await expect(service.asignarTodos(req, todos)).rejects.toThrow(
        UnprocessableEntityException,
      );
      await expect(service.asignarTodos(req, todos)).rejects.toThrow(
        'Todos los campos de interesadoId y id deben ser UUIDs.',
      );
    });

    it('throws UnprocessableEntityException when id is not a valid UUID', async () => {
      const req: RequerimientoDto = { id: 'req-5' } as RequerimientoDto;
      const todos = [
        {
          interesadoId: '11111111-1111-1111-1111-111111111111',
          id: 'invalid-uuid', // invalid UUID
        },
      ] as unknown as Parameters<DestinatariosService['asignarTodos']>[1];

      await expect(service.asignarTodos(req, todos)).rejects.toThrow(
        UnprocessableEntityException,
      );
      await expect(service.asignarTodos(req, todos)).rejects.toThrow(
        'Todos los campos de interesadoId y id deben ser UUIDs.',
      );
    });

    it('handles blocks with no valid todos (empty VALUES)', async () => {
      (repository.query as unknown as jest.Mock).mockResolvedValue(undefined);
      const req: RequerimientoDto = { id: 'req-6' } as RequerimientoDto;
      const todos = [
        {
          interesadoId: null, // invalid
          id: null, // invalid
        },
        {
          interesadoId: '', // invalid
          id: '', // invalid
        },
      ] as unknown as Parameters<DestinatariosService['asignarTodos']>[1];

      await service.asignarTodos(req, todos);

      // Should call once for the block, even though it has no valid todos
      expect(repository.query).toHaveBeenCalledTimes(1);
      const call = (repository.query as unknown as jest.Mock).mock.calls[0];
      expect(typeof call[0]).toBe('string');
      expect(call[1]).toEqual([req.id]);
      // The query should have empty VALUES
      expect(call[0]).toContain('VALUES ');
    });
  });

  describe('obtenerDestinatariosConSuUltimaRespuesta', () => {
    it('filters by destinatario ids when provided (lines 283-285)', async () => {
      const mockQb = {
        innerJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([{ id: 'd1' }]),
      };
      (
        repository as unknown as { createQueryBuilder: jest.Mock }
      ).createQueryBuilder = jest.fn().mockReturnValue(mockQb);
      const out = await service.obtenerDestinatariosConSuUltimaRespuesta(
        'req-1',
        {
          destinatarios: [{ id: 'd1' }],
        } as unknown as DestinatariosService['obtenerDestinatariosConSuUltimaRespuesta'] extends (
          reqId: string,
          dto: infer T,
        ) => Promise<unknown>
          ? T
          : never,
      );
      expect(mockQb.where).toHaveBeenCalledWith(
        'destinatario.requerimiento_id = :requerimientoId',
        { requerimientoId: 'req-1' },
      );
      expect(mockQb.andWhere).toHaveBeenCalledWith(
        'destinatario.id IN (:...ids)',
        { ids: ['d1'] },
      );
      expect(out).toEqual([{ id: 'd1' }]);
    });

    it('does not add id filter when none provided (lines 283-285)', async () => {
      const mockQb = {
        innerJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([{ id: 'dA' }]),
      };
      (
        repository as unknown as { createQueryBuilder: jest.Mock }
      ).createQueryBuilder = jest.fn().mockReturnValue(mockQb);
      const out = await service.obtenerDestinatariosConSuUltimaRespuesta(
        'req-2',
        { destinatarios: [] } as DestinatariosDto,
      );
      expect(mockQb.where).toHaveBeenCalledWith(
        'destinatario.requerimiento_id = :requerimientoId',
        { requerimientoId: 'req-2' },
      );
      expect(mockQb.andWhere).not.toHaveBeenCalled();
      expect(out).toEqual([{ id: 'dA' }]);
    });
  });

  describe('insertar (private method)', () => {
    it('returns empty array when destinatarios is null or undefined', async () => {
      await expect(service['insertar'](null)).resolves.toEqual([]);
      await expect(service['insertar'](undefined)).resolves.toEqual([]);
      await expect(service['insertar']([])).resolves.toEqual([]);
    });
  });

  describe('obtenerUltimaRespuesta (more cases)', () => {
    it('handles multiple plazos with different versions', async () => {
      const plazo1 = {
        version: 1,
        fechaVencimiento: new Date('2024-01-31'),
      } as PlazoDto;
      const plazo2 = {
        version: 3,
        fechaVencimiento: new Date('2024-03-15'),
      } as PlazoDto;
      const plazo3 = {
        version: 2,
        fechaVencimiento: new Date('2024-02-15'),
      } as PlazoDto;
      const respuestas: RespuestaDto[] = [
        { id: 'r1', fecha: new Date('2024-03-01') },
        { id: 'r2', fecha: new Date('2024-03-10') },
      ];
      const destinatario = {
        id: 'd1',
        requerimiento: { plazos: [plazo1, plazo2, plazo3] },
        respuestas,
      } as unknown as DestinatarioEntity;
      (repository.findOne as jest.Mock).mockResolvedValue(destinatario);

      (respuestasService.obtenerRespuesta as jest.Mock).mockResolvedValue({
        id: 'r2',
      } as RespuestaDto);

      const result = await service.obtenerUltimaRespuesta('d1');
      expect(respuestasService.obtenerRespuesta).toHaveBeenCalledWith('r2', {
        adjuntos: true,
        celdas: true,
        destinatario: true,
      });
      expect(result.id).toBe('r2');
    });

    it('picks the latest respuesta within plazo', async () => {
      const plazo1 = {
        version: 1,
        fechaVencimiento: new Date('2024-02-15'),
      } as PlazoDto;
      const respuestas: RespuestaDto[] = [
        { id: 'r1', fecha: new Date('2024-02-01') },
        { id: 'r2', fecha: new Date('2024-02-10') },
        { id: 'r3', fecha: new Date('2024-02-05') },
        { id: 'r4', fecha: new Date('2024-02-12') },
      ];
      const destinatario = {
        id: 'd1',
        requerimiento: { plazos: [plazo1] },
        respuestas,
      } as unknown as DestinatarioEntity;
      (repository.findOne as jest.Mock).mockResolvedValue(destinatario);

      (respuestasService.obtenerRespuesta as jest.Mock).mockResolvedValue({
        id: 'r4',
      } as RespuestaDto);

      const result = await service.obtenerUltimaRespuesta('d1');
      expect(respuestasService.obtenerRespuesta).toHaveBeenCalledWith('r4', {
        adjuntos: true,
        celdas: true,
        destinatario: true,
      });
      expect(result.id).toBe('r4');
    });
  });
});
