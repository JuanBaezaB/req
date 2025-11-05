import {
  BadRequestException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { AdjuntosService } from '../adjuntos/adjuntos.service';
import { AdjuntoDto } from '../adjuntos/dto/adjunto.dto';
import { AuditoriasService } from '../auditorias/auditorias.service';
import { TablaEnum } from '../auditorias/enum/tabla.enum';
import { LambdaService } from '../aws/lambda/lambda.service';
import { PresignedUrlDTO } from '../aws/storage/dto/presigned-url.dto';
import { ActionEnum } from '../aws/storage/enum/action.enum';
import { TipoArchivoEnum } from '../aws/storage/enum/tipo-archivo.enum';
import { StorageService } from '../aws/storage/storage.service';
import { CeldasService } from '../celdas/celdas.service';
import { CeldaDto } from '../celdas/dto/celda.dto';
import { EnvironmentService } from '../config/environment.service';
import { DestinatariosService } from '../destinatarios/destinatarios.service';
import { DestinatarioDto } from '../destinatarios/dto/destinatario.dto';
import { FormularioDto } from '../formularios/dto/formulario.dto';
import { UserInfoDto } from '../guards/dtos/user-info.dto';
import { InteresadoDto } from '../interesados/dto/interesado.dto';
import { InteresadosService } from '../interesados/interesados.service';
import { LoggerService } from '../logger/logger.service';
import NotificacionesEnum from '../notificaciones/enum/notificaciones.enum';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { PaginationService } from '../pagination/pagination.service';
import { PlazoDto } from '../plazos/dto/plazo.dto';
import { PlazosService } from '../plazos/plazos.service';
import { ToDoService } from '../to-do/to-do.service';
import { ObtenerDestinatariosDto } from './dto/obtener-destinatarios.dto';
import { ObtenerRequerimientosQueryDto } from './dto/obtener-requerimientos-query.dto';
import { ObtenerSugerenciasQueryDto } from './dto/obtener-sugerencias-query.dto';
import { ObtenerUrlQueryDto } from './dto/obtener-url-query.dto';
import { RequerimientoDto } from './dto/requerimiento.dto';
import { RequerimientoEntity } from './entities/requerimiento.entity';
import AccionEnum from './enum/accion.enum';
import EstadoEnum from './enum/estado.enum';
import RespuestaEnum from './enum/respuesta.enum';
import TipoRequerimientoEnum from './enum/tipo-requerimiento.enum';
import { RequerimientosService } from './requerimientos.service';

jest.mock('typeorm-transactional', () => ({
  Transactional: () => (_t: unknown, _k: string, d: PropertyDescriptor) => d,
}));

const requerimientoId = 'uuid';
const mockAdjunto = {
  id: 'a1',
  nombre: 'file',
  extension: 'pdf',
  titulo: 'file',
  orden: 1,
  path: 'path',
} as unknown as AdjuntoDto;

const buildMockRequerimiento = (): RequerimientoDto => ({
  id: requerimientoId,
  correlativo: 1,
  titulo: 'Titulo',
  referencia: 'Referencia',
  solicitud: 'Solicitud',
  norma: 'Norma',
  tipo: TipoRequerimientoEnum.CON_ARCHIVOS_ADJUNTOS,
  subNorma: 'Sub',
  publicacion: null,
  estado: EstadoEnum.BORRADOR,
  notificaciones: NotificacionesEnum.TITULAR,
  adjuntos: [mockAdjunto],
  adjuntoSolicitud: mockAdjunto,
  destinatarios: [{ interesadoId: 'int-1' }] as DestinatarioDto[],
  celdas: [],
  formulario: { id: 'f1', columnas: [] } as unknown as FormularioDto,
  plazos: [
    { version: 1, fechaVencimiento: new Date(Date.now() + 86400000) },
  ] as unknown as PlazoDto[],
});

const mockRepository = () => ({
  create: jest.fn(),
  save: jest.fn(),
  merge: jest.fn(),
  findOne: jest.fn(),
  delete: jest.fn(),
  query: jest.fn(),
  createQueryBuilder: jest.fn(() => ({
    select: jest.fn().mockReturnThis(),
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getRawMany: jest.fn(),
  })),
});

describe('RequerimientosService', () => {
  let service: RequerimientosService;
  let repository: jest.Mocked<Repository<RequerimientoEntity>>;
  let adjuntosService: jest.Mocked<AdjuntosService>;
  let toDoService: jest.Mocked<ToDoService>;
  let config: jest.Mocked<EnvironmentService>;
  let storage: jest.Mocked<StorageService>;
  let notif: jest.Mocked<NotificacionesService>;
  let pagination: jest.Mocked<PaginationService>;
  let celdas: jest.Mocked<CeldasService>;
  let destinatarios: jest.Mocked<DestinatariosService>;
  let plazos: jest.Mocked<PlazosService>;
  let interesados: jest.Mocked<InteresadosService>;
  let lambda: jest.Mocked<LambdaService>;
  let mockReq: RequerimientoDto;
  const testUser: UserInfoDto = {
    sub: 'sub',
    nickname: 'nick',
    name: 'Name',
    claims: [],
    preferred_username: 'nick',
    given_name: 'Name',
    email: 'user@test.com',
  };

  beforeEach(async () => {
    mockReq = buildMockRequerimiento();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RequerimientosService,
        {
          provide: getRepositoryToken(RequerimientoEntity),
          useFactory: mockRepository,
        },
        {
          provide: AdjuntosService,
          useValue: {
            crearAdjunto: jest.fn(),
            eliminarAdjuntosDeRequerimiento: jest.fn(),
            obtenerPathArchivoPorIdYOrden: jest.fn(),
            insertarAdjuntos: jest.fn(),
          },
        },
        {
          provide: ToDoService,
          useValue: {
            crearToDosDeRequerimiento: jest.fn(),
            actualizarFechaDeTodos: jest.fn(),
          },
        },
        { provide: EnvironmentService, useValue: { get: jest.fn() } },
        {
          provide: StorageService,
          useValue: {
            obtenerUrlParaDescargarArchivo: jest.fn(),
            obtenerUrlParaCargarArchivo: jest.fn(),
          },
        },
        {
          provide: NotificacionesService,
          useValue: {
            enviarNotificacion: jest.fn(),
            enviarNotificacionPublicarRequerimiento: jest.fn(),
            enviarNotificacionAplazarRequerimiento: jest.fn(),
            enviarNotificacionRecordarResponderRequerimiento: jest.fn(),
          },
        },
        { provide: LoggerService, useValue: { error: jest.fn() } },
        { provide: PaginationService, useValue: { paginate: jest.fn() } },
        { provide: AuditoriasService, useValue: { crear: jest.fn() } },
        {
          provide: CeldasService,
          useValue: {
            insertarCeldas: jest.fn(),
            validarTiposDeDatos: jest.fn(),
            eliminarCeldasDeRequerimiento: jest.fn(),
          },
        },
        {
          provide: DestinatariosService,
          useValue: {
            insertarDestinatarios: jest.fn(),
            eliminarDestinatariosDeRequerimiento: jest.fn(),
            asignarTodos: jest.fn(),
            obtenerDestinatariosSinRespuestaDeRequerimiento: jest.fn(),
          },
        },
        {
          provide: PlazosService,
          useValue: {
            crearPlazo: jest.fn(),
            eliminarPlazosDeRequerimiento: jest.fn(),
          },
        },
        {
          provide: InteresadosService,
          useValue: {
            obtenerInteresados: jest.fn().mockResolvedValue([]),
            obtenerCorreosDeInteresados: jest.fn().mockReturnValue([]),
            obtenerInteresadosPorIds: jest.fn().mockResolvedValue([]),
            obtenerInteresadosMap: jest.fn().mockResolvedValue(new Map()),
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

    service = module.get(RequerimientosService);
    repository = module.get(getRepositoryToken(RequerimientoEntity));
    adjuntosService = module.get(AdjuntosService);
    toDoService = module.get(ToDoService);
    config = module.get(EnvironmentService);
    storage = module.get(StorageService);
    notif = module.get(NotificacionesService);
    pagination = module.get(PaginationService);
    celdas = module.get(CeldasService);
    destinatarios = module.get(DestinatariosService);
    plazos = module.get(PlazosService);
    interesados = module.get(InteresadosService);
    lambda = module.get(LambdaService);
    (pagination.paginate as jest.Mock).mockResolvedValue({
      data: [{ destinatarios: [{ id: 'd1' }] } as unknown as RequerimientoDto],
      meta: {},
    });
    (repository.query as jest.Mock).mockResolvedValue([
      { destinatario_id: 'd1', id: null },
    ]);
  });

  afterEach(() => jest.clearAllMocks());

  describe('crear', () => {
    it('creates requerimiento and defaults vencimiento when missing', async () => {
      const dto = {
        ...(mockReq as unknown as RequerimientoDto),
      } as RequerimientoDto;
      delete (dto as Partial<RequerimientoDto>).vencimiento;
      repository.create.mockReturnValue(
        mockReq as unknown as RequerimientoEntity,
      );
      repository.save.mockResolvedValue(
        mockReq as unknown as RequerimientoEntity,
      );
      const out = await service.crear(dto);
      expect(repository.create).toHaveBeenCalled();
      expect(out).toBeInstanceOf(RequerimientoDto);
      expect(out.plazos?.[0].version).toBe(1);
    });
    it('creates requerimiento with valid vencimiento', async () => {
      const dto = {
        ...(mockReq as unknown as RequerimientoDto),
        vencimiento: new Date(Date.now() + 86400000),
      } as RequerimientoDto;
      repository.create.mockReturnValue(
        mockReq as unknown as RequerimientoEntity,
      );
      repository.save.mockResolvedValue(
        mockReq as unknown as RequerimientoEntity,
      );
      const out = await service.crear(dto);
      expect(repository.create).toHaveBeenCalled();
      expect(out).toBeInstanceOf(RequerimientoDto);
      expect(out.plazos?.[0].version).toBe(1);
    });
    it('creates requerimiento with invalid vencimiento (covers lines 69-75)', async () => {
      const dto = {
        ...(mockReq as unknown as RequerimientoDto),
        vencimiento: new Date('invalid-date'),
      } as RequerimientoDto;
      repository.create.mockReturnValue(
        mockReq as unknown as RequerimientoEntity,
      );
      repository.save.mockResolvedValue(
        mockReq as unknown as RequerimientoEntity,
      );
      const out = await service.crear(dto);
      expect(repository.create).toHaveBeenCalled();
      expect(out).toBeInstanceOf(RequerimientoDto);
      expect(out.plazos?.[0].version).toBe(1);
      // Verify that the default vencimiento was set (1 year from now)
      expect(out.plazos?.[0].fechaVencimiento).toBeDefined();
    });
  });

  describe('obtenerRequerimiento', () => {
    it('returns dto', async () => {
      repository.findOne.mockResolvedValue(
        mockReq as unknown as RequerimientoEntity,
      );
      const out = await service.obtenerRequerimiento(requerimientoId);
      expect(out.id).toBe(requerimientoId);
    });
    it('covers reduce to select max version plazo (line 139)', async () => {
      const withPlazos = {
        ...(mockReq as unknown as RequerimientoDto),
        plazos: [
          { version: 1, fechaVencimiento: new Date('2025-01-01') },
          { version: 2, fechaVencimiento: new Date('2026-01-01') },
        ],
      } as RequerimientoDto;
      repository.findOne.mockResolvedValue(
        withPlazos as unknown as RequerimientoEntity,
      );
      const out = await service.obtenerRequerimiento(requerimientoId);
      expect(out.vencimiento?.toString()).toBe(
        new Date('2026-01-01').toString(),
      );
    });
    it('throws when missing', async () => {
      repository.findOne.mockResolvedValue(
        null as unknown as RequerimientoEntity,
      );
      await expect(
        service.obtenerRequerimiento(requerimientoId),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('publicarRequerimiento', () => {
    const user = { email: 'test@example.com' } as UserInfoDto;
    it('updates state, audits and triggers bg tasks', async () => {
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue({
        id: requerimientoId,
        ...(mockReq as unknown as RequerimientoDto),
      });
      (repository.merge as unknown as jest.Mock).mockImplementation(
        (entity: RequerimientoEntity, dto: Partial<RequerimientoEntity>) => ({
          ...(entity as unknown as RequerimientoEntity),
          ...dto,
        }),
      );
      (repository.save as unknown as jest.Mock).mockImplementation(
        async (entity: RequerimientoEntity) => entity,
      );
      const setImmediateSpy = jest
        .spyOn(global, 'setImmediate')
        .mockImplementation(((
          h: (...a: unknown[]) => void,
          ...a: unknown[]
        ) => {
          h(...a);
          return 0 as unknown as NodeJS.Immediate;
        }) as unknown as typeof setImmediate);
      await service.publicarRequerimiento(requerimientoId, user);
      expect(
        (service as unknown as { auditoriasService: AuditoriasService })
          .auditoriasService.crear,
      ).toHaveBeenCalledWith({
        email: user.email,
        parentId: requerimientoId,
        parentType: TablaEnum.REQUERIMIENTO,
      });
      expect(setImmediateSpy).toHaveBeenCalled();
      setImmediateSpy.mockRestore();
    });
    it('covers background processing with notifications and batching (lines 373-393)', async () => {
      const mockRequerimiento = {
        id: requerimientoId,
        ...(mockReq as unknown as RequerimientoDto),
      } as RequerimientoDto;
      jest
        .spyOn(service, 'obtenerRequerimiento')
        .mockResolvedValue(mockRequerimiento);
      (repository.merge as unknown as jest.Mock).mockImplementation(
        (entity: RequerimientoEntity, dto: Partial<RequerimientoEntity>) => ({
          ...(entity as unknown as RequerimientoEntity),
          ...dto,
        }),
      );
      (repository.save as unknown as jest.Mock).mockImplementation(
        async (entity: RequerimientoEntity) => entity,
      );
      (toDoService.crearToDosDeRequerimiento as jest.Mock).mockResolvedValue([
        { interesadoId: 'i1' },
        { interesadoId: 'i2' },
        { interesadoId: 'i3' },
      ]);
      (config.get as jest.Mock).mockReturnValue(2);
      (interesados.obtenerInteresadosPorIds as jest.Mock).mockResolvedValue([
        { id: 'i1' },
        { id: 'i2' },
        { id: 'i3' },
      ]);
      (interesados.obtenerCorreosDeInteresados as jest.Mock).mockReturnValue([
        'a@a.com',
        'b@b.com',
        'c@c.com',
      ]);
      (
        notif.enviarNotificacionPublicarRequerimiento as jest.Mock
      ).mockResolvedValue(undefined);
      const setImmediateSpy = jest
        .spyOn(global, 'setImmediate')
        .mockImplementation(((
          h: (...a: unknown[]) => void,
          ...a: unknown[]
        ) => {
          h(...a);
          return 0 as unknown as NodeJS.Immediate;
        }) as unknown as typeof setImmediate);
      await service.publicarRequerimiento(requerimientoId, user);
      setImmediateSpy.mockRestore();
      // Wait for async processing
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(toDoService.crearToDosDeRequerimiento).toHaveBeenCalled();
      expect(
        notif.enviarNotificacionPublicarRequerimiento,
      ).toHaveBeenCalledTimes(2);
      expect(
        (notif.enviarNotificacionPublicarRequerimiento as jest.Mock).mock
          .calls[0][0],
      ).toEqual(['a@a.com', 'b@b.com']);
      expect(
        (notif.enviarNotificacionPublicarRequerimiento as jest.Mock).mock
          .calls[1][0],
      ).toEqual(['c@c.com']);
    });
    it('covers error handling in background processing (line 155)', async () => {
      const mockRequerimiento = {
        id: requerimientoId,
        ...(mockReq as unknown as RequerimientoDto),
      } as RequerimientoDto;
      jest
        .spyOn(service, 'obtenerRequerimiento')
        .mockResolvedValue(mockRequerimiento);
      (repository.merge as unknown as jest.Mock).mockImplementation(
        (entity: RequerimientoEntity, dto: Partial<RequerimientoEntity>) => ({
          ...(entity as unknown as RequerimientoEntity),
          ...dto,
        }),
      );
      (repository.save as unknown as jest.Mock).mockImplementation(
        async (entity: RequerimientoEntity) => entity,
      );
      (toDoService.crearToDosDeRequerimiento as jest.Mock).mockRejectedValue(
        new Error('Background processing error'),
      );
      const setImmediateSpy = jest
        .spyOn(global, 'setImmediate')
        .mockImplementation(((
          h: (...a: unknown[]) => void,
          ...a: unknown[]
        ) => {
          h(...a);
          return 0 as unknown as NodeJS.Immediate;
        }) as unknown as typeof setImmediate);
      await service.publicarRequerimiento(requerimientoId, user);
      setImmediateSpy.mockRestore();
      // Wait for async processing
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(service['logger'].error).toHaveBeenCalledWith(
        `Error al procesar tareas en segundo plano para publicar requerimiento ${requerimientoId}`,
        expect.any(Error),
      );
    });
    it('validations (estado, vencimiento, destinatarios, titulo, tipo)', async () => {
      const noBorr = {
        ...(mockReq as unknown as RequerimientoDto),
        estado: EstadoEnum.PUBLICADO,
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(noBorr);
      await expect(
        service.publicarRequerimiento(requerimientoId, user),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
      const vencInv: RequerimientoDto = {
        ...(mockReq as unknown as RequerimientoDto),
        plazos: [
          { version: 1, fechaVencimiento: new Date('x') as unknown as Date },
        ],
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(vencInv);
      await expect(
        service.publicarRequerimiento(requerimientoId, user),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
      const vencPas = {
        ...(mockReq as unknown as RequerimientoDto),
        plazos: [
          { version: 1, fechaVencimiento: new Date(Date.now() - 86400000) },
        ],
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(vencPas);
      await expect(
        service.publicarRequerimiento(requerimientoId, user),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
      const sinDest = {
        ...(mockReq as unknown as RequerimientoDto),
        destinatarios: [],
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(sinDest);
      await expect(
        service.publicarRequerimiento(requerimientoId, user),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
      const sinTitulo = {
        ...(mockReq as unknown as RequerimientoDto),
        titulo: '',
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(sinTitulo);
      await expect(
        service.publicarRequerimiento(requerimientoId, user),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
      const sinTitular: RequerimientoDto = {
        ...(mockReq as unknown as RequerimientoDto),
        notificaciones: 0 as unknown as NotificacionesEnum,
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(sinTitular);
      await expect(
        service.publicarRequerimiento(requerimientoId, user),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
      const noSoport: RequerimientoDto = {
        ...(mockReq as unknown as RequerimientoDto),
        tipo: 'X' as unknown as TipoRequerimientoEnum,
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(noSoport);
      await expect(
        service.publicarRequerimiento(requerimientoId, user),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    });
    it('covers referencia validation (line 202)', async () => {
      const sinReferencia = {
        ...(mockReq as unknown as RequerimientoDto),
        referencia: '',
      } as RequerimientoDto;
      jest
        .spyOn(service, 'obtenerRequerimiento')
        .mockResolvedValue(sinReferencia);
      await expect(
        service.publicarRequerimiento(requerimientoId, user),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    });
    it('covers solicitud validation (line 208)', async () => {
      const sinSolicitud = {
        ...(mockReq as unknown as RequerimientoDto),
        solicitud: '',
      } as RequerimientoDto;
      jest
        .spyOn(service, 'obtenerRequerimiento')
        .mockResolvedValue(sinSolicitud);
      await expect(
        service.publicarRequerimiento(requerimientoId, user),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    });
    it('covers formulario required for PLAN_DE_ACCION (line 258)', async () => {
      const planSinFormulario: RequerimientoDto = {
        id: requerimientoId,
        ...(mockReq as unknown as RequerimientoDto),
        tipo: TipoRequerimientoEnum.PLAN_DE_ACCION,
        formulario: undefined as unknown as FormularioDto,
      } as RequerimientoDto;
      jest
        .spyOn(service, 'obtenerRequerimiento')
        .mockResolvedValue(planSinFormulario);
      await expect(
        service.publicarRequerimiento(requerimientoId, user),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    });
    it('covers adjuntos validation (line 215)', async () => {
      const sinAdjuntos = {
        ...(mockReq as unknown as RequerimientoDto),
        tipo: TipoRequerimientoEnum.CON_ARCHIVOS_ADJUNTOS,
        adjuntos: [],
      } as RequerimientoDto;
      jest
        .spyOn(service, 'obtenerRequerimiento')
        .mockResolvedValue(sinAdjuntos);
      await expect(
        service.publicarRequerimiento(requerimientoId, user),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    });
    it('PLAN_DE_ACCION calls validarTiposDeDatos', async () => {
      const plan: RequerimientoDto = {
        id: requerimientoId,
        ...(mockReq as unknown as RequerimientoDto),
        tipo: TipoRequerimientoEnum.PLAN_DE_ACCION,
        formulario: {
          columnas: [{ numero: 1, respuesta: false }],
        } as FormularioDto,
        celdas: [{ fila: 1, columna: 1 } as CeldaDto],
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(plan);
      (repository.merge as unknown as jest.Mock).mockImplementation(
        (entity: RequerimientoEntity, dto: Partial<RequerimientoEntity>) => ({
          ...(entity as unknown as RequerimientoEntity),
          ...dto,
        }),
      );
      (repository.save as unknown as jest.Mock).mockImplementation(
        async (entity: RequerimientoEntity) => entity,
      );
      await service.publicarRequerimiento(requerimientoId, user);
      expect(celdas.validarTiposDeDatos).toHaveBeenCalled();
    });
    it('covers columna.respuesta = true branch (line 238)', async () => {
      const plan: RequerimientoDto = {
        id: requerimientoId,
        ...(mockReq as unknown as RequerimientoDto),
        tipo: TipoRequerimientoEnum.PLAN_DE_ACCION,
        formulario: {
          columnas: [{ numero: 1, respuesta: true }],
        } as FormularioDto,
        celdas: [{ fila: 1, columna: 1 } as CeldaDto],
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(plan);
      (repository.merge as unknown as jest.Mock).mockImplementation(
        (entity: RequerimientoEntity, dto: Partial<RequerimientoEntity>) => ({
          ...(entity as unknown as RequerimientoEntity),
          ...dto,
        }),
      );
      (repository.save as unknown as jest.Mock).mockImplementation(
        async (entity: RequerimientoEntity) => entity,
      );
      await service.publicarRequerimiento(requerimientoId, user);
      expect(celdas.validarTiposDeDatos).not.toHaveBeenCalled();
    });
  });

  describe('eliminarRequerimiento', () => {
    it('deletes BORRADOR and returns', async () => {
      jest
        .spyOn(service, 'obtenerRequerimiento')
        .mockResolvedValue({ ...(mockReq as unknown as RequerimientoDto) });
      await service.eliminarRequerimiento(requerimientoId);
      expect(
        adjuntosService.eliminarAdjuntosDeRequerimiento,
      ).toHaveBeenCalled();
      expect(repository.delete).toHaveBeenCalledWith(requerimientoId);
    });
    it('returns early on NotFound', async () => {
      jest
        .spyOn(service, 'obtenerRequerimiento')
        .mockRejectedValue(new NotFoundException());
      await expect(
        service.eliminarRequerimiento(requerimientoId),
      ).resolves.toBeUndefined();
    });
    it('throws on non-NotFound', async () => {
      jest
        .spyOn(service, 'obtenerRequerimiento')
        .mockRejectedValue(new Error('db'));
      await expect(
        service.eliminarRequerimiento(requerimientoId),
      ).rejects.toThrow('db');
    });
    it('throws when not BORRADOR', async () => {
      const noBorr = {
        ...(mockReq as unknown as RequerimientoDto),
        estado: EstadoEnum.PUBLICADO,
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(noBorr);
      await expect(
        service.eliminarRequerimiento(requerimientoId),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    });
  });

  describe('obtenerUrl', () => {
    it('PUT success', async () => {
      (config.get as jest.Mock).mockReturnValue('bucket');
      jest
        .spyOn(service, 'obtenerRequerimiento')
        .mockResolvedValue({ ...(mockReq as unknown as RequerimientoDto) });
      (storage.obtenerUrlParaCargarArchivo as jest.Mock).mockResolvedValue({
        url: 'u',
      } as PresignedUrlDTO);
      const out = await service.obtenerUrl('id', {
        action: ActionEnum.PUT,
        archivo: 'f',
        extension: 'pdf',
      } as ObtenerUrlQueryDto);
      expect(out.url).toBe('u');
    });
    it('GET SOLICITUD throws when adjuntoSolicitud missing', async () => {
      (config.get as jest.Mock).mockReturnValue('bucket');
      const req = {
        ...(mockReq as unknown as RequerimientoDto),
        adjuntoSolicitud: null,
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(req);
      await expect(
        service.obtenerUrl('id', {
          action: ActionEnum.GET,
          tipo: TipoArchivoEnum.SOLICITUD,
          orden: 1,
        } as ObtenerUrlQueryDto),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
    it('covers else if branch for REQUERIMIENTO type (line 295)', async () => {
      (config.get as jest.Mock).mockReturnValue('bucket');
      const req = {
        ...(mockReq as unknown as RequerimientoDto),
        adjuntos: [{ orden: 1, path: 'test/path' }],
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(req);
      (storage.obtenerUrlParaDescargarArchivo as jest.Mock).mockResolvedValue({
        url: 'download-url',
      } as PresignedUrlDTO);
      const out = await service.obtenerUrl('id', {
        action: ActionEnum.GET,
        tipo: TipoArchivoEnum.REQUERIMIENTO,
        orden: 1,
      } as ObtenerUrlQueryDto);
      expect(out.url).toBe('download-url');
    });
    it('covers else branch when tipo is neither SOLICITUD nor REQUERIMIENTO (line 295)', async () => {
      (config.get as jest.Mock).mockReturnValue('bucket');
      const req = {
        ...(mockReq as unknown as RequerimientoDto),
        adjuntos: [{ orden: 1, path: 'test/path' }],
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(req);
      await expect(
        service.obtenerUrl('id', {
          action: ActionEnum.GET,
          tipo: 'INVALID_TYPE',
          orden: 1,
        } as ObtenerUrlQueryDto),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
    it('covers adjuntoSolicitud logic (line 293) - now works correctly', async () => {
      (config.get as jest.Mock).mockReturnValue('bucket');
      const req = {
        ...(mockReq as unknown as RequerimientoDto),
        adjuntoSolicitud: { orden: 1, path: 'test/path' },
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(req);
      (storage.obtenerUrlParaDescargarArchivo as jest.Mock).mockResolvedValue({
        url: 'download-url',
      } as PresignedUrlDTO);
      const out = await service.obtenerUrl('id', {
        action: ActionEnum.GET,
        tipo: TipoArchivoEnum.SOLICITUD,
        orden: 1,
      } as ObtenerUrlQueryDto);
      expect(out.url).toBe('download-url');
      expect(storage.obtenerUrlParaDescargarArchivo).toHaveBeenCalledWith(
        'bucket',
        'test/path',
      );
    });
    it('covers obtenerUrlParaDescargarArchivo return (line 303) - now works correctly', async () => {
      (config.get as jest.Mock).mockReturnValue('bucket');
      const req = {
        ...(mockReq as unknown as RequerimientoDto),
        adjuntos: [{ orden: 1, path: 'test/path' }],
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(req);
      (storage.obtenerUrlParaDescargarArchivo as jest.Mock).mockResolvedValue({
        url: 'download-url',
      } as PresignedUrlDTO);
      const out = await service.obtenerUrl('id', {
        action: ActionEnum.GET,
        tipo: TipoArchivoEnum.REQUERIMIENTO,
        orden: 1,
      } as ObtenerUrlQueryDto);
      expect(out.url).toBe('download-url');
      expect(storage.obtenerUrlParaDescargarArchivo).toHaveBeenCalledWith(
        'bucket',
        'test/path',
      );
    });
    it('GET REQUERIMIENTO throws when adjunto not found', async () => {
      (config.get as jest.Mock).mockReturnValue('bucket');
      const req = {
        ...(mockReq as unknown as RequerimientoDto),
        adjuntos: [{ orden: 2, path: 'test/path' }],
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(req);
      await expect(
        service.obtenerUrl('id', {
          action: ActionEnum.GET,
          tipo: TipoArchivoEnum.REQUERIMIENTO,
          orden: 1,
        } as ObtenerUrlQueryDto),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
    it('GET throws when adjunto missing', async () => {
      (config.get as jest.Mock).mockReturnValue('bucket');
      const req = {
        ...(mockReq as unknown as RequerimientoDto),
        adjuntos: [],
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(req);
      await expect(
        service.obtenerUrl('id', {
          action: ActionEnum.GET,
          tipo: TipoArchivoEnum.REQUERIMIENTO,
          orden: 1,
        } as ObtenerUrlQueryDto),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('obtenerSugerencias', () => {
    it('returns suggestions', async () => {
      const qb = {
        select: jest.fn().mockReturnThis(),
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        innerJoin: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getRawMany: jest.fn().mockResolvedValue([{ id: '1', titulo: 'T' }]),
      } as unknown as SelectQueryBuilder<RequerimientoEntity>;
      (repository.createQueryBuilder as jest.Mock).mockReturnValue(qb);
      const out = await service.obtenerSugerencias(
        {
          campo: 'titulo',
          valor: 'T',
          limite: 10,
          fechaInicio: new Date('2024-01-01'),
          fechaFin: new Date('2024-12-31'),
          interesadoId: 'int-1',
        } as ObtenerSugerenciasQueryDto,
        testUser,
      );
      expect(out.length).toBe(1);
    });
    it('adds estado filter when accion VISUALIZAR (line 484)', async () => {
      const qb = {
        select: jest.fn().mockReturnThis(),
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        innerJoin: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getRawMany: jest.fn().mockResolvedValue([]),
      } as unknown as SelectQueryBuilder<RequerimientoEntity>;
      (repository.createQueryBuilder as jest.Mock).mockReturnValue(qb);

      await service.obtenerSugerencias(
        {
          campo: 'titulo',
          valor: 'abc',
          limite: 5,
          fechaInicio: new Date('2024-01-01'),
          fechaFin: new Date('2024-12-31'),
          accion: AccionEnum.VISUALIZAR,
          interesadoId: 'int-1',
        } as ObtenerSugerenciasQueryDto,
        testUser,
      );

      expect(qb.andWhere).toHaveBeenCalledWith(
        'requerimiento.estado IN (:...estados)',
        { estados: [EstadoEnum.PUBLICADO, EstadoEnum.CERRADO] },
      );
    });
    it('throws when non-coordinator without interesadoId (line 514)', async () => {
      const qb = {
        select: jest.fn().mockReturnThis(),
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        innerJoin: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getRawMany: jest.fn().mockResolvedValue([]),
      } as unknown as SelectQueryBuilder<RequerimientoEntity>;
      (repository.createQueryBuilder as jest.Mock).mockReturnValue(qb);

      await expect(
        service.obtenerSugerencias(
          {
            campo: 'titulo',
            valor: 'abc',
            limite: 5,
            fechaInicio: new Date('2024-01-01'),
            fechaFin: new Date('2024-12-31'),
          } as unknown as ObtenerSugerenciasQueryDto,
          testUser,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
    it('covers subquery logic (lines 456-473)', async () => {
      const mockSubQb = {
        select: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        from: jest.fn().mockReturnThis(),
        groupBy: jest.fn().mockReturnThis(),
        having: jest.fn().mockReturnThis(),
        andHaving: jest.fn().mockReturnThis(),
      };
      const qb: Partial<SelectQueryBuilder<RequerimientoEntity>> = {
        select: jest.fn().mockReturnThis(),
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        innerJoin: jest.fn().mockImplementation((cb) => {
          if (typeof cb === 'function') {
            cb(mockSubQb as unknown as SelectQueryBuilder<RequerimientoEntity>);
          }
          return qb as unknown as SelectQueryBuilder<RequerimientoEntity>;
        }),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getRawMany: jest.fn().mockResolvedValue([{ id: '1', titulo: 'T' }]),
      };
      (repository.createQueryBuilder as jest.Mock).mockReturnValue(qb);
      await service.obtenerSugerencias(
        {
          campo: 'titulo',
          valor: 'T',
          limite: 10,
          fechaInicio: new Date('2024-01-01'),
          fechaFin: new Date('2024-12-31'),
          interesadoId: 'int-1',
        } as ObtenerSugerenciasQueryDto,
        testUser,
      );
      expect(mockSubQb.select).toHaveBeenCalledWith(
        'plazo.requerimiento_id',
        'reqId',
      );
      expect(mockSubQb.addSelect).toHaveBeenCalledWith(
        'MAX(plazo.fecha_vencimiento)',
        'maxVencimiento',
      );
      expect(mockSubQb.groupBy).toHaveBeenCalledWith('plazo.requerimiento_id');
      expect(mockSubQb.having).toHaveBeenCalled();
      expect(mockSubQb.andHaving).toHaveBeenCalled();
    });
  });

  describe('obtenerRequerimientos', () => {
    it('paginates and validates dates', async () => {
      const qb = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        innerJoin: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
      } as unknown as SelectQueryBuilder<RequerimientoEntity>;
      (repository.createQueryBuilder as jest.Mock).mockReturnValue(qb);
      (pagination.paginate as jest.Mock).mockResolvedValue({
        data: [],
        meta: {},
      });
      await service.obtenerRequerimientos(
        {
          pagina: 1,
          limite: 10,
          fechaInicio: new Date('2024-01-01'),
          fechaFin: new Date('2024-12-31'),
          interesadoId: 'int-1',
        } as ObtenerRequerimientosQueryDto,
        testUser,
      );
      await expect(
        service.obtenerRequerimientos(
          {
            pagina: 1,
            limite: 10,
            fechaInicio: new Date('2024-12-31'),
            fechaFin: new Date('2024-01-01'),
            interesadoId: 'int-1',
          } as ObtenerRequerimientosQueryDto,
          testUser,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
    it('covers titulo filter (line 413)', async () => {
      const qb = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        innerJoin: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
      } as unknown as SelectQueryBuilder<RequerimientoEntity>;
      (repository.createQueryBuilder as jest.Mock).mockReturnValue(qb);
      (pagination.paginate as jest.Mock).mockResolvedValue({
        data: [],
        meta: {},
      });
      await service.obtenerRequerimientos(
        {
          pagina: 1,
          limite: 10,
          fechaInicio: new Date('2024-01-01'),
          fechaFin: new Date('2024-12-31'),
          titulo: 'test',
          interesadoId: 'int-1',
        } as ObtenerRequerimientosQueryDto,
        testUser,
      );
      expect(qb.andWhere).toHaveBeenCalledWith(
        'requerimiento.titulo LIKE :titulo',
        { titulo: '%test%' },
      );
    });
    it('covers estados filter (line 419)', async () => {
      const qb = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        innerJoin: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
      } as unknown as SelectQueryBuilder<RequerimientoEntity>;
      (repository.createQueryBuilder as jest.Mock).mockReturnValue(qb);
      (pagination.paginate as jest.Mock).mockResolvedValue({
        data: [],
        meta: {},
      });
      await service.obtenerRequerimientos(
        {
          pagina: 1,
          limite: 10,
          fechaInicio: new Date('2024-01-01'),
          fechaFin: new Date('2024-12-31'),
          estados: [EstadoEnum.PUBLICADO],
          interesadoId: 'int-1',
        } as ObtenerRequerimientosQueryDto,
        testUser,
      );
      expect(qb.andWhere).toHaveBeenCalledWith(
        'requerimiento.estado IN (:...estados)',
        { estados: [EstadoEnum.PUBLICADO] },
      );
    });
    it('covers date range filter (lines 426-432)', async () => {
      const qb = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        innerJoin: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
      } as unknown as SelectQueryBuilder<RequerimientoEntity>;
      (repository.createQueryBuilder as jest.Mock).mockReturnValue(qb);
      (pagination.paginate as jest.Mock).mockResolvedValue({
        data: [],
        meta: {},
      });
      await service.obtenerRequerimientos(
        {
          pagina: 1,
          limite: 10,
          fechaInicio: new Date('2024-01-01'),
          fechaFin: new Date('2024-12-31'),
          interesadoId: 'int-1',
        } as ObtenerRequerimientosQueryDto,
        testUser,
      );
      expect(qb.andWhere).toHaveBeenCalled();
      expect(qb.orderBy).toHaveBeenCalledWith(
        'requerimiento.correlativo',
        'DESC',
      );
    });
    it('covers date validation with 2+ year difference (line 458)', async () => {
      const fechaInicio = new Date('2024-01-01');
      const fechaFin = new Date('2026-01-02'); // More than 2 years
      await expect(
        service.obtenerRequerimientos(
          {
            pagina: 1,
            limite: 10,
            fechaInicio,
            fechaFin,
            interesadoId: 'int-1',
          } as ObtenerRequerimientosQueryDto,
          testUser,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
    it('covers correlativo filter (line 408)', async () => {
      const qb = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        innerJoin: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
      } as unknown as SelectQueryBuilder<RequerimientoEntity>;
      (repository.createQueryBuilder as jest.Mock).mockReturnValue(qb);
      (pagination.paginate as jest.Mock).mockResolvedValue({
        data: [],
        meta: {},
      });
      await service.obtenerRequerimientos(
        {
          pagina: 1,
          limite: 10,
          fechaInicio: new Date('2024-01-01'),
          fechaFin: new Date('2024-12-31'),
          correlativo: 1,
          interesadoId: 'int-1',
        } as ObtenerRequerimientosQueryDto,
        testUser,
      );
      expect(qb.andWhere).toHaveBeenCalledWith(
        'requerimiento.correlativo LIKE :correlativo',
        { correlativo: '%1%' },
      );
    });
    it('covers subquery logic in obtenerRequerimientos (lines 538-554)', async () => {
      const mockSubQb = {
        select: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        from: jest.fn().mockReturnThis(),
        groupBy: jest.fn().mockReturnThis(),
        having: jest.fn().mockReturnThis(),
        andHaving: jest.fn().mockReturnThis(),
      };
      const qb: Partial<SelectQueryBuilder<RequerimientoEntity>> = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        innerJoin: jest.fn().mockImplementation((cb) => {
          if (typeof cb === 'function') {
            cb(mockSubQb as unknown as SelectQueryBuilder<RequerimientoEntity>);
          }
          return qb as unknown as SelectQueryBuilder<RequerimientoEntity>;
        }),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
      };
      (repository.createQueryBuilder as jest.Mock).mockReturnValue(qb);
      (pagination.paginate as jest.Mock).mockResolvedValue({
        data: [],
        meta: {},
      });
      await service.obtenerRequerimientos(
        {
          pagina: 1,
          limite: 10,
          fechaInicio: new Date('2024-01-01'),
          fechaFin: new Date('2024-12-31'),
          interesadoId: 'int-1',
        } as ObtenerRequerimientosQueryDto,
        testUser,
      );
      expect(mockSubQb.select).toHaveBeenCalledWith(
        'plazo.requerimiento_id',
        'reqId',
      );
      expect(mockSubQb.addSelect).toHaveBeenCalledWith(
        'MAX(plazo.fecha_vencimiento)',
        'maxVencimiento',
      );
      expect(mockSubQb.groupBy).toHaveBeenCalledWith('plazo.requerimiento_id');
      expect(mockSubQb.having).toHaveBeenCalled();
      expect(mockSubQb.andHaving).toHaveBeenCalled();
    });
    it('adds default estado filter when VISUALIZAR and no estados (line 577)', async () => {
      const qb = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        innerJoin: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
      } as unknown as SelectQueryBuilder<RequerimientoEntity>;
      (repository.createQueryBuilder as jest.Mock).mockReturnValue(qb);
      (pagination.paginate as jest.Mock).mockResolvedValue({
        data: [],
        meta: {},
      });

      await service.obtenerRequerimientos(
        {
          pagina: 1,
          limite: 10,
          fechaInicio: new Date('2024-01-01'),
          fechaFin: new Date('2024-12-31'),
          accion: AccionEnum.VISUALIZAR,
          interesadoId: 'int-1',
        } as ObtenerRequerimientosQueryDto,
        testUser,
      );

      expect(qb.andWhere).toHaveBeenCalledWith(
        'requerimiento.estado IN (:...estados)',
        { estados: [EstadoEnum.PUBLICADO, EstadoEnum.CERRADO] },
      );
    });
    it('maps vencimiento y version desde ultimo plazo (line 596)', async () => {
      const qb = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        innerJoin: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
      } as unknown as SelectQueryBuilder<RequerimientoEntity>;
      (repository.createQueryBuilder as jest.Mock).mockReturnValue(qb);
      const plazos = [
        { version: 1, fechaVencimiento: new Date('2024-01-01') },
        { version: 3, fechaVencimiento: new Date('2024-03-01') },
        { version: 2, fechaVencimiento: new Date('2024-02-01') },
      ];
      (pagination.paginate as jest.Mock).mockResolvedValue({
        data: [{ plazos, destinatarios: [{ id: 'd1' }] }],
        meta: {},
      });

      const result = await service.obtenerRequerimientos(
        {
          pagina: 1,
          limite: 10,
          fechaInicio: new Date('2024-01-01'),
          fechaFin: new Date('2024-12-31'),
          interesadoId: 'int-1',
        } as ObtenerRequerimientosQueryDto,
        testUser,
      );

      expect(result.data[0].version).toBe(3);
      expect(result.data[0].vencimiento?.toString()).toBe(
        new Date('2024-03-01').toString(),
      );
    });
    it('adjunta ultima respuesta y marca RespuestaEnum NO/SI (lines 685-695)', async () => {
      const qb = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        innerJoin: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
      } as unknown as SelectQueryBuilder<RequerimientoEntity>;
      (repository.createQueryBuilder as jest.Mock).mockReturnValue(qb);
      (pagination.paginate as jest.Mock).mockResolvedValue({
        data: [
          { id: 'r1', destinatarios: [{ id: 'd1' }] },
          { id: 'r2', destinatarios: [{ id: 'd2' }] },
        ],
        meta: {},
      });
      (repository.query as jest.Mock).mockResolvedValue([
        { destinatario_id: 'd1', id: null, fecha: null },
        { destinatario_id: 'd2', id: 'resp2', fecha: new Date() },
      ]);

      const result = await service.obtenerRequerimientos(
        {
          pagina: 1,
          limite: 10,
          fechaInicio: new Date('2024-01-01'),
          fechaFin: new Date('2024-12-31'),
          interesadoId: 'int-1',
        } as ObtenerRequerimientosQueryDto,
        testUser,
      );

      const r1 = result.data.find((r) => r.id === 'r1');
      const r2 = result.data.find((r) => r.id === 'r2');
      expect(r1?.respuesta).toBe(RespuestaEnum.NO);
      expect(r1?.destinatarios[0].respuestas.length).toBe(0);
      expect(r2?.respuesta).toBe(RespuestaEnum.SI);
      expect(r2?.destinatarios[0].respuestas.length).toBe(1);
    });
    it('throws when non-coordinator without interesadoId (line 725)', async () => {
      const qb = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        innerJoin: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
      } as unknown as SelectQueryBuilder<RequerimientoEntity>;
      (repository.createQueryBuilder as jest.Mock).mockReturnValue(qb);

      await expect(
        service.obtenerRequerimientos(
          {
            pagina: 1,
            limite: 10,
            fechaInicio: new Date('2024-01-01'),
            fechaFin: new Date('2024-12-31'),
          } as unknown as ObtenerRequerimientosQueryDto,
          testUser,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('actualizar', () => {
    it('updates BORRADOR and persists relations by tipo', async () => {
      const reqPlan = {
        ...(mockReq as unknown as RequerimientoDto),
        tipo: TipoRequerimientoEnum.PLAN_DE_ACCION,
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(reqPlan);
      (repository.merge as unknown as jest.Mock).mockImplementation(
        (e: RequerimientoEntity, d: Partial<RequerimientoEntity>) => ({
          ...(e as unknown as RequerimientoEntity),
          ...d,
        }),
      );
      (repository.save as unknown as jest.Mock).mockImplementation(
        async (e: RequerimientoEntity) => e,
      );
      (adjuntosService.crearAdjunto as jest.Mock).mockResolvedValue(
        mockAdjunto,
      );
      (adjuntosService.insertarAdjuntos as jest.Mock).mockImplementation(
        async (a) => a,
      );
      (celdas.insertarCeldas as jest.Mock).mockImplementation(async (c) => c);
      (destinatarios.insertarDestinatarios as jest.Mock).mockResolvedValue([]);
      const dto: RequerimientoDto = {
        titulo: 'Nuevo',
        adjuntos: [
          {
            nombre: 'file',
            extension: 'pdf',
            titulo: 'file',
            orden: 1,
          } as AdjuntoDto,
        ],
        adjuntoSolicitud: {
          nombre: 'sol',
          extension: 'pdf',
          titulo: 'sol',
        } as AdjuntoDto,
        celdas: [{ fila: 1, columna: 1 } as CeldaDto],
        destinatarios: [{ interesadoId: 'X' } as DestinatarioDto],
      };
      const out = await service.actualizar(requerimientoId, dto);
      expect(out.titulo).toBe('Nuevo');
      expect(adjuntosService.crearAdjunto).toHaveBeenCalled();
      expect(celdas.insertarCeldas).toHaveBeenCalled();
      expect(destinatarios.insertarDestinatarios).toHaveBeenCalled();
    });
    it('covers plazo creation (line 580)', async () => {
      const req = {
        ...(mockReq as unknown as RequerimientoDto),
        plazos: [{ version: 1, fechaVencimiento: new Date() }],
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(req);
      (repository.merge as unknown as jest.Mock).mockImplementation(
        (e: RequerimientoEntity, d: Partial<RequerimientoEntity>) => ({
          ...(e as unknown as RequerimientoEntity),
          ...(d as unknown as RequerimientoEntity),
        }),
      );
      (repository.save as unknown as jest.Mock).mockImplementation(
        async (e: RequerimientoEntity) => e,
      );
      (plazos.crearPlazo as jest.Mock).mockResolvedValue({
        version: 2,
        fechaVencimiento: new Date(),
      });
      (destinatarios.insertarDestinatarios as jest.Mock).mockResolvedValue([]);
      const dto: RequerimientoDto = {
        titulo: 'Nuevo',
        vencimiento: new Date(Date.now() + 86400000),
        destinatarios: [{ interesadoId: 'X' } as DestinatarioDto],
      };
      await service.actualizar(requerimientoId, dto);
      expect(plazos.crearPlazo).toHaveBeenCalled();
    });
    it('covers CON_ARCHIVOS_ADJUNTOS type (lines 589-590)', async () => {
      const req = {
        ...(mockReq as unknown as RequerimientoDto),
        tipo: TipoRequerimientoEnum.CON_ARCHIVOS_ADJUNTOS,
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(req);
      (repository.merge as unknown as jest.Mock).mockImplementation(
        (e: RequerimientoEntity, d: Partial<RequerimientoEntity>) => ({
          ...(e as unknown as RequerimientoEntity),
          ...(d as unknown as RequerimientoEntity),
        }),
      );
      (repository.save as unknown as jest.Mock).mockImplementation(
        async (e: RequerimientoEntity) => e,
      );
      (adjuntosService.insertarAdjuntos as jest.Mock).mockImplementation(
        async (a) => a,
      );
      (destinatarios.insertarDestinatarios as jest.Mock).mockResolvedValue([]);
      const dto: RequerimientoDto = {
        titulo: 'Nuevo',
        adjuntos: [
          {
            nombre: 'file',
            extension: 'pdf',
            titulo: 'file',
            orden: 1,
          } as AdjuntoDto,
        ],
        destinatarios: [{ interesadoId: 'X' } as DestinatarioDto],
      };
      await service.actualizar(requerimientoId, dto);
      expect(adjuntosService.insertarAdjuntos).toHaveBeenCalled();
    });
    it('covers else if branch for PLAN_DE_ACCION type (line 589)', async () => {
      const req = {
        ...(mockReq as unknown as RequerimientoDto),
        tipo: TipoRequerimientoEnum.PLAN_DE_ACCION,
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(req);
      (repository.merge as unknown as jest.Mock).mockImplementation(
        (e: RequerimientoEntity, d: Partial<RequerimientoEntity>) => ({
          ...(e as unknown as RequerimientoEntity),
          ...(d as unknown as RequerimientoEntity),
        }),
      );
      (repository.save as unknown as jest.Mock).mockImplementation(
        async (e: RequerimientoEntity) => e,
      );
      (celdas.insertarCeldas as jest.Mock).mockImplementation(async (c) => c);
      (destinatarios.insertarDestinatarios as jest.Mock).mockResolvedValue([]);
      const dto: RequerimientoDto = {
        titulo: 'Nuevo',
        celdas: [{ fila: 1, columna: 1 } as CeldaDto],
        destinatarios: [{ interesadoId: 'X' } as DestinatarioDto],
      };
      await service.actualizar(requerimientoId, dto);
      expect(celdas.insertarCeldas).toHaveBeenCalled();
    });
    it('covers else branch when tipo is neither CON_ARCHIVOS_ADJUNTOS nor PLAN_DE_ACCION (line 589)', async () => {
      const req = {
        ...(mockReq as unknown as RequerimientoDto),
        tipo: 'INVALID_TYPE' as unknown as TipoRequerimientoEnum,
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(req);
      (repository.merge as unknown as jest.Mock).mockImplementation(
        (e: RequerimientoEntity, d: Partial<RequerimientoEntity>) => ({
          ...(e as unknown as RequerimientoEntity),
          ...(d as unknown as RequerimientoEntity),
        }),
      );
      (repository.save as unknown as jest.Mock).mockImplementation(
        async (e: RequerimientoEntity) => e,
      );
      (destinatarios.insertarDestinatarios as jest.Mock).mockResolvedValue([]);
      const dto: RequerimientoDto = {
        titulo: 'Nuevo',
        destinatarios: [{ interesadoId: 'X' } as DestinatarioDto],
      };
      await service.actualizar(requerimientoId, dto);
      expect(adjuntosService.insertarAdjuntos).not.toHaveBeenCalled();
      expect(celdas.insertarCeldas).not.toHaveBeenCalled();
    });
    it('throws when not BORRADOR', async () => {
      const noBorr = {
        ...(mockReq as unknown as RequerimientoDto),
        estado: EstadoEnum.PUBLICADO,
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(noBorr);
      await expect(
        service.actualizar(requerimientoId, { titulo: 'Nuevo' }),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    });
  });

  describe('aplazarRequerimiento', () => {
    it('creates new plazo and returns dto', async () => {
      const pub = {
        ...(mockReq as unknown as RequerimientoDto),
        estado: EstadoEnum.PUBLICADO,
        plazos: [
          { version: 1, fechaVencimiento: new Date(Date.now() + 86400000) },
        ],
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(pub);
      (plazos.crearPlazo as jest.Mock).mockResolvedValue({
        version: 2,
        fechaVencimiento: new Date(Date.now() + 2 * 86400000),
      });
      const out = await service.aplazarRequerimiento(requerimientoId, {
        vencimiento: new Date(Date.now() + 2 * 86400000),
      });
      expect(out).toBeInstanceOf(RequerimientoDto);
    });
    it('covers vencimiento validation (line 650)', async () => {
      const pub = {
        ...(mockReq as unknown as RequerimientoDto),
        estado: EstadoEnum.PUBLICADO,
        plazos: [
          { version: 1, fechaVencimiento: new Date(Date.now() + 86400000) },
        ],
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(pub);
      await expect(
        service.aplazarRequerimiento(requerimientoId, {
          vencimiento: null,
        }),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
      await expect(
        service.aplazarRequerimiento(requerimientoId, {
          vencimiento: new Date('invalid'),
        }),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    });
    it('covers future date validation (line 656)', async () => {
      const pub = {
        ...(mockReq as unknown as RequerimientoDto),
        estado: EstadoEnum.PUBLICADO,
        plazos: [
          { version: 1, fechaVencimiento: new Date(Date.now() + 86400000) },
        ],
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(pub);
      await expect(
        service.aplazarRequerimiento(requerimientoId, {
          vencimiento: new Date(Date.now() - 86400000),
        }),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    });
    it('covers plazoMasReciente reduce (line 663)', async () => {
      const pub = {
        ...(mockReq as unknown as RequerimientoDto),
        estado: EstadoEnum.PUBLICADO,
        plazos: [
          { version: 1, fechaVencimiento: new Date(Date.now() + 86400000) },
          { version: 2, fechaVencimiento: new Date(Date.now() + 2 * 86400000) },
        ],
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(pub);
      (plazos.crearPlazo as jest.Mock).mockResolvedValue({
        version: 3,
        fechaVencimiento: new Date(Date.now() + 3 * 86400000),
      });
      await service.aplazarRequerimiento(requerimientoId, {
        vencimiento: new Date(Date.now() + 3 * 86400000),
      });
      expect(plazos.crearPlazo).toHaveBeenCalled();
    });
    it('covers reduce with multiple plazos and different versions (line 663)', async () => {
      const pub = {
        ...(mockReq as unknown as RequerimientoDto),
        estado: EstadoEnum.PUBLICADO,
        plazos: [
          { version: 3, fechaVencimiento: new Date(Date.now() + 3 * 86400000) },
          { version: 1, fechaVencimiento: new Date(Date.now() + 86400000) },
          { version: 2, fechaVencimiento: new Date(Date.now() + 2 * 86400000) },
        ],
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(pub);
      (plazos.crearPlazo as jest.Mock).mockResolvedValue({
        version: 4,
        fechaVencimiento: new Date(Date.now() + 4 * 86400000),
      });
      await service.aplazarRequerimiento(requerimientoId, {
        vencimiento: new Date(Date.now() + 4 * 86400000),
      });
      expect(plazos.crearPlazo).toHaveBeenCalled();
    });
    it('covers background batching and logging (lines 678-682, 757-797)', async () => {
      const pub = {
        ...(mockReq as unknown as RequerimientoDto),
        estado: EstadoEnum.PUBLICADO,
        destinatarios: [
          { interesadoId: 'i1' } as DestinatarioDto,
          { interesadoId: 'i2' } as DestinatarioDto,
          { interesadoId: 'i3' } as DestinatarioDto,
        ],
        plazos: [
          { version: 1, fechaVencimiento: new Date(Date.now() + 86400000) },
        ],
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(pub);
      (plazos.crearPlazo as jest.Mock).mockResolvedValue({
        version: 2,
        fechaVencimiento: new Date(Date.now() + 2 * 86400000),
      });
      (config.get as jest.Mock).mockReturnValue(2);
      (interesados.obtenerInteresadosPorIds as jest.Mock).mockResolvedValue([
        { id: 'i1' },
        { id: 'i2' },
        { id: 'i3' },
      ]);
      (interesados.obtenerCorreosDeInteresados as jest.Mock).mockReturnValue([
        'a@a.com',
        'b@b.com',
        'c@c.com',
      ]);
      (
        notif.enviarNotificacionAplazarRequerimiento as jest.Mock
      ).mockResolvedValue(undefined);
      const setImmediateSpy = jest
        .spyOn(global, 'setImmediate')
        .mockImplementation(((
          h: (...a: unknown[]) => void,
          ...a: unknown[]
        ) => {
          h(...a);
          return 0 as unknown as NodeJS.Immediate;
        }) as unknown as typeof setImmediate);
      await service.aplazarRequerimiento(requerimientoId, {
        vencimiento: new Date(Date.now() + 2 * 86400000),
      });
      setImmediateSpy.mockRestore();
      await new Promise((r) => setTimeout(r, 0));
      expect(
        notif.enviarNotificacionAplazarRequerimiento,
      ).toHaveBeenCalledTimes(2);
      expect(
        (notif.enviarNotificacionAplazarRequerimiento as jest.Mock).mock
          .calls[0][0],
      ).toEqual(['a@a.com', 'b@b.com']);
      expect(
        (notif.enviarNotificacionAplazarRequerimiento as jest.Mock).mock
          .calls[1][0],
      ).toEqual(['c@c.com']);
    });
    it('covers fechaVencimiento validation (line 673)', async () => {
      const pub = {
        ...(mockReq as unknown as RequerimientoDto),
        estado: EstadoEnum.PUBLICADO,
        plazos: [{ version: 1, fechaVencimiento: null }],
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(pub);
      await expect(
        service.aplazarRequerimiento(requerimientoId, {
          vencimiento: new Date(Date.now() + 2 * 86400000),
        }),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    });
    it('covers date comparison (line 679)', async () => {
      const pub = {
        ...(mockReq as unknown as RequerimientoDto),
        estado: EstadoEnum.PUBLICADO,
        plazos: [
          { version: 1, fechaVencimiento: new Date(Date.now() + 2 * 86400000) },
        ],
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(pub);
      await expect(
        service.aplazarRequerimiento(requerimientoId, {
          vencimiento: new Date(Date.now() + 86400000),
        }),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    });
    it('validation errors', async () => {
      const borr = {
        ...(mockReq as unknown as RequerimientoDto),
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(borr);
      await expect(
        service.aplazarRequerimiento(requerimientoId, {
          vencimiento: new Date(Date.now() + 2 * 86400000),
        }),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    });
  });

  describe('cerrarRequerimientos', () => {
    it('should close published requirements within date range', async () => {
      const mockIds = [{ r_id: 'id1' }, { r_id: 'id2' }];
      const mockQueryBuilder = {
        select: jest.fn().mockReturnThis(),
        leftJoin: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        groupBy: jest.fn().mockReturnThis(),
        having: jest.fn().mockReturnThis(),
        andHaving: jest.fn().mockReturnThis(),
        setParameters: jest.fn().mockReturnThis(),
        getRawMany: jest.fn().mockReturnValue(Promise.resolve(mockIds)),
        update: jest.fn().mockReturnThis(),
        set: jest.fn().mockReturnThis(),
        whereInIds: jest.fn().mockReturnThis(),
        execute: jest.fn().mockResolvedValue({ affected: 2 }),
      };

      (repository.createQueryBuilder as jest.Mock).mockReturnValue(
        mockQueryBuilder,
      );

      await service.cerrarRequerimientos();

      expect(mockQueryBuilder.select).toHaveBeenCalledWith('r.id');
      expect(mockQueryBuilder.leftJoin).toHaveBeenCalledWith('r.plazos', 'p');
      expect(mockQueryBuilder.where).toHaveBeenCalledWith(
        'r.estado = :estado',
        { estado: EstadoEnum.PUBLICADO },
      );
      expect(mockQueryBuilder.groupBy).toHaveBeenCalledWith('r.id');
      expect(mockQueryBuilder.having).toHaveBeenCalledWith(
        'MAX(p.fecha_vencimiento) >= :fechaInicio',
      );
      expect(mockQueryBuilder.andHaving).toHaveBeenCalledWith(
        'MAX(p.fecha_vencimiento) < :fechaFin',
      );
      expect(mockQueryBuilder.update).toHaveBeenCalledWith(RequerimientoEntity);
      expect(mockQueryBuilder.set).toHaveBeenCalledWith({
        estado: EstadoEnum.CERRADO,
      });
      expect(mockQueryBuilder.whereInIds).toHaveBeenCalledWith(['id1', 'id2']);
      expect(mockQueryBuilder.execute).toHaveBeenCalled();
    });

    it('should not update when no requirements found', async () => {
      const mockQueryBuilder = {
        select: jest.fn().mockReturnThis(),
        leftJoin: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        groupBy: jest.fn().mockReturnThis(),
        having: jest.fn().mockReturnThis(),
        andHaving: jest.fn().mockReturnThis(),
        setParameters: jest.fn().mockReturnThis(),
        getRawMany: jest.fn().mockReturnValue(Promise.resolve([])),
        update: jest.fn().mockReturnThis(),
        set: jest.fn().mockReturnThis(),
        whereInIds: jest.fn().mockReturnThis(),
        execute: jest.fn().mockResolvedValue({ affected: 0 }),
      };

      (repository.createQueryBuilder as jest.Mock).mockReturnValue(
        mockQueryBuilder,
      );

      await service.cerrarRequerimientos();

      expect(mockQueryBuilder.getRawMany).toHaveBeenCalled();
      expect(mockQueryBuilder.update).not.toHaveBeenCalled();
      expect(mockQueryBuilder.execute).not.toHaveBeenCalled();
    });
  });

  describe('obtenerUrlDescargaRespuestas', () => {
    it('returns { url: null } when there are no sources', async () => {
      const reqPub = {
        ...(mockReq as unknown as RequerimientoDto),
        estado: EstadoEnum.PUBLICADO,
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(reqPub);
      (interesados.obtenerInteresadosMap as jest.Mock).mockResolvedValue(
        new Map(),
      );
      (destinatarios.obtenerDestinatariosConSuUltimaRespuesta as unknown as jest.Mock) =
        jest.fn().mockResolvedValue([]);
      (config.get as jest.Mock).mockImplementation((k: string) => {
        if (k) return 'any-value';
        return 'any-value';
      });

      const out = await service.obtenerUrlDescargaRespuestas('req-1', {
        destinatariosIds: [],
      } as unknown as never);

      expect(out).toEqual({ url: null });
      expect(lambda.invokeLambda).not.toHaveBeenCalled();
      expect(storage.obtenerUrlParaDescargarArchivo).not.toHaveBeenCalled();
    });

    it('invokes lambda and returns download url when there are sources', async () => {
      const reqPub = {
        ...(mockReq as unknown as RequerimientoDto),
        estado: EstadoEnum.PUBLICADO,
        correlativo: 99,
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(reqPub);
      (config.get as jest.Mock).mockImplementation((k: string) => {
        if (k) return 'cfg';
        return 'cfg';
      });

      (interesados.obtenerInteresadosMap as jest.Mock).mockResolvedValue(
        new Map([
          [
            'int-1',
            { id: 'int-1', rutEmpresa: '12.345.678-9', nombreFantasia: 'X' },
          ],
        ]),
      );

      (destinatarios.obtenerDestinatariosConSuUltimaRespuesta as unknown as jest.Mock) =
        jest.fn().mockResolvedValue([
          {
            interesadoId: 'int-1',
            respuestas: [
              {
                adjuntos: [
                  { path: 'a/b/c', nombre: 'n1', extension: 'pdf' },
                  { path: 'd/e/f', nombre: 'n2', extension: 'docx' },
                ],
              },
            ],
          },
        ]);

      (lambda.invokeLambda as jest.Mock).mockResolvedValue(undefined);
      (storage.obtenerUrlParaDescargarArchivo as jest.Mock).mockResolvedValue({
        url: 'signed-url',
      } as PresignedUrlDTO);

      const out = await service.obtenerUrlDescargaRespuestas('req-1', {
        destinatariosIds: ['d1'],
      } as unknown as never);

      expect(lambda.invokeLambda).toHaveBeenCalled();
      expect(storage.obtenerUrlParaDescargarArchivo).toHaveBeenCalled();
      expect(out.url).toBe('signed-url');
    });
    it('throws when requerimiento no PUBLICADO/CERRADO (line 1417)', async () => {
      const req = {
        ...(mockReq as unknown as RequerimientoDto),
        estado: EstadoEnum.BORRADOR,
      } as RequerimientoDto;
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(req);
      await expect(
        service.obtenerUrlDescargaRespuestas('req-1', {
          destinatariosIds: ['d1'],
        } as unknown as never),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    });
  });

  describe('validarRequerimiento - adjunto validation', () => {
    it('should throw when adjunto missing titulo', async () => {
      const req = {
        ...buildMockRequerimiento(),
        estado: EstadoEnum.BORRADOR,
        adjuntos: [
          {
            ...mockAdjunto,
            titulo: null, // missing titulo
          },
        ],
      };
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(req);

      await expect(
        service.publicarRequerimiento(requerimientoId, {
          email: 'test@test.com',
        } as UserInfoDto),
      ).rejects.toThrow(
        'El requerimiento no puede ser publicado porque el adjunto file no tiene un título.',
      );
    });

    it('should throw when adjunto missing orden', async () => {
      const req = {
        ...buildMockRequerimiento(),
        estado: EstadoEnum.BORRADOR,
        adjuntos: [
          {
            ...mockAdjunto,
            orden: null, // missing orden
          },
        ],
      };
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(req);

      await expect(
        service.publicarRequerimiento(requerimientoId, {
          email: 'test@test.com',
        } as UserInfoDto),
      ).rejects.toThrow(
        'El requerimiento no puede ser publicado porque el adjunto file no tiene una orden.',
      );
    });

    it('should throw when adjunto missing path', async () => {
      const req = {
        ...buildMockRequerimiento(),
        estado: EstadoEnum.BORRADOR,
        adjuntos: [
          {
            ...mockAdjunto,
            path: null, // missing path
          },
        ],
      };
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(req);

      await expect(
        service.publicarRequerimiento(requerimientoId, {
          email: 'test@test.com',
        } as UserInfoDto),
      ).rejects.toThrow(
        'El requerimiento no puede ser publicado porque el adjunto file no tiene una ruta.',
      );
    });

    it('should throw when adjunto missing extension', async () => {
      const req = {
        ...buildMockRequerimiento(),
        estado: EstadoEnum.BORRADOR,
        adjuntos: [
          {
            ...mockAdjunto,
            extension: null, // missing extension
          },
        ],
      };
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(req);

      await expect(
        service.publicarRequerimiento(requerimientoId, {
          email: 'test@test.com',
        } as UserInfoDto),
      ).rejects.toThrow(
        'El requerimiento no puede ser publicado porque el adjunto file no tiene una extensión.',
      );
    });

    it('should throw when adjunto missing nombre', async () => {
      const req = {
        ...buildMockRequerimiento(),
        estado: EstadoEnum.BORRADOR,
        adjuntos: [
          {
            ...mockAdjunto,
            nombre: null, // missing nombre
          },
        ],
      };
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(req);

      await expect(
        service.publicarRequerimiento(requerimientoId, {
          email: 'test@test.com',
        } as UserInfoDto),
      ).rejects.toThrow(
        'El requerimiento no puede ser publicado porque el adjunto null no tiene un nombre.',
      );
    });
  });

  describe('background processing error handling', () => {
    it('should log error when aplazar background processing fails', async () => {
      const pub = {
        ...(mockReq as unknown as RequerimientoDto),
        estado: EstadoEnum.PUBLICADO,
        destinatarios: [{ interesadoId: 'i1' } as DestinatarioDto],
        plazos: [
          { version: 1, fechaVencimiento: new Date(Date.now() + 86400000) },
        ],
      } as RequerimientoDto;

      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(pub);
      (plazos.crearPlazo as jest.Mock).mockResolvedValue({
        version: 2,
        fechaVencimiento: new Date(Date.now() + 2 * 86400000),
      });

      // Make the background processing fail by making toDoService.actualizarFechaDeTodos throw
      (toDoService.actualizarFechaDeTodos as jest.Mock).mockImplementation(
        () => {
          throw new Error('Background processing failed');
        },
      );

      // Mock setImmediate to execute callback immediately
      const setImmediateSpy = jest
        .spyOn(global, 'setImmediate')
        .mockImplementation((callback: () => void) => {
          // Execute the callback immediately (it should catch the error and log it)
          callback();
          return 1 as unknown as NodeJS.Immediate; // setImmediate returns an Immediate object
        });

      await service.aplazarRequerimiento(requerimientoId, {
        vencimiento: new Date(Date.now() + 2 * 86400000),
      });

      expect(setImmediateSpy).toHaveBeenCalled();

      // Wait a bit for the async callback to complete
      await new Promise((resolve) => setTimeout(resolve, 10));

      expect(
        (service as unknown as { logger: { error: jest.Mock } }).logger.error,
      ).toHaveBeenCalledWith(
        `Error al procesar tareas en segundo plano para aplazar requerimiento ${requerimientoId}`,
        expect.any(Error),
      );

      setImmediateSpy.mockRestore();
    });
  });

  describe('edge case coverage', () => {
    it('should cover plazoMasReciente reduce edge case (line 139)', async () => {
      const req = {
        ...buildMockRequerimiento(),
        plazos: [
          { version: 2, fechaVencimiento: new Date(Date.now() + 86400000) },
          { version: 1, fechaVencimiento: new Date(Date.now() + 2 * 86400000) }, // lower version should not be selected
        ],
      };

      (repository.findOne as jest.Mock).mockResolvedValue(req);

      const result = await service.obtenerRequerimiento(requerimientoId);

      // Should select the plazo with version 2 (higher version)
      expect(result.vencimiento).toEqual(req.plazos[0].fechaVencimiento);
    });

    it('should cover empty interesados early return (line 399)', async () => {
      const pub = {
        ...(mockReq as unknown as RequerimientoDto),
        estado: EstadoEnum.BORRADOR,
        adjuntos: [mockAdjunto],
        destinatarios: [{ interesadoId: 'i1' } as DestinatarioDto],
        plazos: [
          { version: 1, fechaVencimiento: new Date(Date.now() + 86400000) },
        ],
      } as RequerimientoDto;

      const updatedReq = {
        ...pub,
        estado: EstadoEnum.PUBLICADO,
        publicacion: expect.any(Date),
      };

      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue(pub);
      jest
        .spyOn(
          service as unknown as { actualizarRequerimiento: jest.Mock },
          'actualizarRequerimiento',
        )
        .mockResolvedValue(updatedReq);
      (toDoService.crearToDosDeRequerimiento as jest.Mock).mockResolvedValue([
        { interesadoId: 'i1' },
      ]);
      (destinatarios.asignarTodos as jest.Mock).mockResolvedValue(undefined);

      // Mock interesados service to return empty array
      (interesados.obtenerInteresadosPorIds as jest.Mock).mockResolvedValue([]);

      // Mock setImmediate to execute callback immediately
      const setImmediateSpy = jest
        .spyOn(global, 'setImmediate')
        .mockImplementation((callback: () => void) => {
          callback();
          return 1 as unknown as NodeJS.Immediate;
        });

      const userInfo = {
        email: 'test@test.com',
        sub: 'test-sub',
        nickname: 'test-nickname',
        name: 'Test User',
        claims: [],
        preferred_username: 'test_user',
        given_name: 'Test',
      } as UserInfoDto;

      await service.publicarRequerimiento(requerimientoId, userInfo);

      expect(setImmediateSpy).toHaveBeenCalled();
      // The test should wait for the async setImmediate callback
      await new Promise((resolve) => setTimeout(resolve, 10));
      expect(interesados.obtenerInteresadosPorIds).toHaveBeenCalledWith(['i1']);
      // Should not call notification service since interesados is empty
      expect(
        notif.enviarNotificacionPublicarRequerimiento,
      ).not.toHaveBeenCalled();

      setImmediateSpy.mockRestore();
    });
  });

  describe('obtenerInteresados', () => {
    it('should return interesados from destinatarios', async () => {
      const mockInteresados = [
        { id: 'int-1', nombre: 'Interesado 1' },
        { id: 'int-2', nombre: 'Interesado 2' },
      ];
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue({
        ...mockReq,
        destinatarios: [
          { id: 'd1', interesadoId: 'int-1' } as DestinatarioDto,
          { id: 'd2', interesadoId: 'int-2' } as DestinatarioDto,
        ],
      });
      (interesados.obtenerInteresados as jest.Mock).mockResolvedValue(
        mockInteresados,
      );

      const result = await service.obtenerInteresados(requerimientoId);

      expect(result.length).toBe(2);
      expect(service.obtenerRequerimiento).toHaveBeenCalledWith(
        requerimientoId,
        { destinatarios: true },
      );
    });

    it('should filter out undefined interesados', async () => {
      const mockInteresados = [{ id: 'int-1', nombre: 'Interesado 1' }];
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue({
        ...mockReq,
        destinatarios: [
          { id: 'd1', interesadoId: 'int-1' } as DestinatarioDto,
          { id: 'd2', interesadoId: 'int-999' } as DestinatarioDto,
        ],
      });
      (interesados.obtenerInteresados as jest.Mock).mockResolvedValue(
        mockInteresados,
      );

      const result = await service.obtenerInteresados(requerimientoId);

      expect(result.length).toBe(1);
      expect(result[0].id).toBe('int-1');
    });
  });

  describe('obtenerDestinatarios', () => {
    it('should return destinatarios with filters', async () => {
      const mockRawData = [
        {
          id: 'd1',
          interesado_id: 'int-1',
          todo_id: 'todo-1',
          respuesta_id: null,
          fecha_respuesta: null,
        },
      ];

      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue({
        ...mockReq,
        estado: EstadoEnum.PUBLICADO,
        plazos: [
          { version: 1, fechaVencimiento: new Date(Date.now() + 86400000) },
        ],
      } as RequerimientoDto);

      (repository.query as jest.Mock).mockResolvedValue(mockRawData);
      (interesados.obtenerInteresadosMap as jest.Mock).mockResolvedValue(
        new Map([
          [
            'int-1',
            {
              id: 'int-1',
              nombreFantasia: 'Test Company',
              rutEmpresa: '12345678-9',
            },
          ],
        ]),
      );

      const filtros = {
        respuesta: [RespuestaEnum.NO],
      } as ObtenerDestinatariosDto;

      const result = await service.obtenerDestinatarios(
        requerimientoId,
        filtros,
      );

      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });

    it('should not require estado PUBLICADO o CERRADO', async () => {
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue({
        ...mockReq,
        estado: EstadoEnum.BORRADOR,
      });

      const filtros = {} as ObtenerDestinatariosDto;

      await expect(
        service.obtenerDestinatarios(requerimientoId, filtros),
      ).resolves.toBeDefined();
    });

    it('should validate fechaInicio < fechaFin', async () => {
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue({
        ...mockReq,
        estado: EstadoEnum.PUBLICADO,
        publicacion: new Date('2024-01-01'),
        plazos: [
          { version: 1, fechaVencimiento: new Date('2024-12-31') },
        ] as PlazoDto[],
      });

      const filtros = {
        fechaInicio: new Date('2024-12-31'),
        fechaFin: new Date('2024-01-01'),
      } as ObtenerDestinatariosDto;

      await expect(
        service.obtenerDestinatarios(requerimientoId, filtros),
      ).rejects.toThrow('La fechaInicio debe ser menor que la fechaFin');
    });

    it('should allow fechaFin after vencimiento (no validation enforced)', async () => {
      const vencimiento = new Date('2024-12-31');
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue({
        ...mockReq,
        estado: EstadoEnum.PUBLICADO,
        publicacion: new Date('2024-01-01'),
        plazos: [{ version: 1, fechaVencimiento: vencimiento }] as PlazoDto[],
      });

      const filtros = {
        fechaInicio: new Date('2024-01-01'),
        fechaFin: new Date('2025-01-01'),
      } as ObtenerDestinatariosDto;

      await expect(
        service.obtenerDestinatarios(requerimientoId, filtros),
      ).resolves.toBeDefined();
    });

    it('should allow fechaInicio before publicacion (no validation enforced)', async () => {
      const publicacion = new Date('2024-06-01');
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue({
        ...mockReq,
        estado: EstadoEnum.PUBLICADO,
        publicacion: publicacion,
        plazos: [
          { version: 1, fechaVencimiento: new Date('2024-12-31') },
        ] as PlazoDto[],
      });

      const filtros = {
        fechaInicio: new Date('2024-01-01'),
        fechaFin: new Date('2024-12-01'),
      } as ObtenerDestinatariosDto;

      await expect(
        service.obtenerDestinatarios(requerimientoId, filtros),
      ).resolves.toBeDefined();
    });

    it('should handle interesados filter with batching', async () => {
      const mockRawData = [
        {
          id: 'd1',
          interesado_id: 'int-1',
          todo_id: 'todo-1',
          respuesta_id: 'r1',
          fecha_respuesta: new Date(),
        },
      ];

      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue({
        ...mockReq,
        estado: EstadoEnum.PUBLICADO,
        plazos: [
          { version: 1, fechaVencimiento: new Date(Date.now() + 86400000) },
        ],
      } as RequerimientoDto);

      (config.get as jest.Mock).mockReturnValue(2);
      (repository.query as jest.Mock).mockResolvedValue(mockRawData);
      (interesados.obtenerInteresadosMap as jest.Mock).mockResolvedValue(
        new Map([
          [
            'int-1',
            {
              id: 'int-1',
              nombreFantasia: 'Test',
              rutEmpresa: '12345678-9',
            },
          ],
        ]),
      );

      const filtros = {
        interesados: [
          { id: 'int-1' },
          { id: 'int-2' },
          { id: 'int-3' },
        ] as InteresadoDto[],
      } as ObtenerDestinatariosDto;

      const result = await service.obtenerDestinatarios(
        requerimientoId,
        filtros,
      );

      expect(result).toBeDefined();
      expect(repository.query).toHaveBeenCalled();
    });

    it('should build query with respuesta = SI filter', async () => {
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue({
        ...mockReq,
        estado: EstadoEnum.PUBLICADO,
        plazos: [
          { version: 1, fechaVencimiento: new Date(Date.now() + 86400000) },
        ],
      } as RequerimientoDto);

      (repository.query as jest.Mock).mockResolvedValue([]);
      (interesados.obtenerInteresadosMap as jest.Mock).mockResolvedValue(
        new Map(),
      );

      const filtros = {
        respuesta: [RespuestaEnum.SI],
      } as ObtenerDestinatariosDto;

      await service.obtenerDestinatarios(requerimientoId, filtros);

      expect(repository.query).toHaveBeenCalled();
      const query = (repository.query as jest.Mock).mock.calls[0][0];
      expect(query).toContain('lp.id IS NOT NULL');
    });

    it('should build query with both SI and NO respuesta filter', async () => {
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue({
        ...mockReq,
        estado: EstadoEnum.PUBLICADO,
        plazos: [
          { version: 1, fechaVencimiento: new Date(Date.now() + 86400000) },
        ],
      } as RequerimientoDto);

      (repository.query as jest.Mock).mockResolvedValue([]);
      (interesados.obtenerInteresadosMap as jest.Mock).mockResolvedValue(
        new Map(),
      );

      const filtros = {
        respuesta: [RespuestaEnum.SI, RespuestaEnum.NO],
      } as ObtenerDestinatariosDto;

      await service.obtenerDestinatarios(requerimientoId, filtros);

      expect(repository.query).toHaveBeenCalled();
      const query = (repository.query as jest.Mock).mock.calls[0][0];
      expect(query).not.toContain('lp.id IS NULL');
      expect(query).not.toContain('lp.id IS NOT NULL');
    });

    it('should handle date range filter in query', async () => {
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue({
        ...mockReq,
        estado: EstadoEnum.PUBLICADO,
        publicacion: new Date('2024-01-01'),
        plazos: [
          { version: 1, fechaVencimiento: new Date('2024-12-31') },
        ] as PlazoDto[],
      });

      (repository.query as jest.Mock).mockResolvedValue([]);
      (interesados.obtenerInteresadosMap as jest.Mock).mockResolvedValue(
        new Map(),
      );

      const filtros = {
        fechaInicio: new Date('2024-02-01'),
        fechaFin: new Date('2024-11-01'),
      } as ObtenerDestinatariosDto;

      await service.obtenerDestinatarios(requerimientoId, filtros);

      expect(repository.query).toHaveBeenCalled();
      const query = (repository.query as jest.Mock).mock.calls[0][0];
      expect(query).toContain('lp.fecha >= @1 AND lp.fecha <= @2');
    });
  });

  describe('enviarRecordatorioNoRespondidos', () => {
    it('should send reminders to destinatarios without response', async () => {
      const mockDestinatarios = [
        { id: 'd1', interesadoId: 'int-1' } as DestinatarioDto,
        { id: 'd2', interesadoId: 'int-2' } as DestinatarioDto,
      ];

      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue({
        ...mockReq,
        estado: EstadoEnum.PUBLICADO,
        plazos: [
          { version: 1, fechaVencimiento: new Date(Date.now() + 86400000) },
        ],
      } as RequerimientoDto);

      (
        destinatarios.obtenerDestinatariosSinRespuestaDeRequerimiento as jest.Mock
      ).mockResolvedValue(mockDestinatarios);

      (interesados.obtenerInteresadosPorIds as jest.Mock).mockResolvedValue([
        { id: 'int-1' },
        { id: 'int-2' },
      ]);

      (interesados.obtenerCorreosDeInteresados as jest.Mock).mockReturnValue([
        'test1@test.com',
        'test2@test.com',
      ]);

      (config.get as jest.Mock).mockReturnValue(10);

      (
        notif.enviarNotificacionRecordarResponderRequerimiento as jest.Mock
      ).mockResolvedValue(undefined);

      const setImmediateSpy = jest
        .spyOn(global, 'setImmediate')
        .mockImplementation(
          (callback: (...args: unknown[]) => void, ...args: unknown[]) => {
            callback(...args);
            return 1 as unknown as NodeJS.Immediate;
          },
        );

      await service.enviarRecordatorioNoRespondidos(requerimientoId);

      expect(
        destinatarios.obtenerDestinatariosSinRespuestaDeRequerimiento,
      ).toHaveBeenCalledWith(requerimientoId);

      await new Promise((resolve) => setTimeout(resolve, 10));

      setImmediateSpy.mockRestore();
    });

    it('should throw when requerimiento is not PUBLICADO', async () => {
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue({
        ...mockReq,
        estado: EstadoEnum.BORRADOR,
      });

      await expect(
        service.enviarRecordatorioNoRespondidos(requerimientoId),
      ).rejects.toThrow('El requerimiento debe estar publicado');
    });

    it('should handle empty destinatarios list', async () => {
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue({
        ...mockReq,
        estado: EstadoEnum.PUBLICADO,
        plazos: [
          { version: 1, fechaVencimiento: new Date(Date.now() + 86400000) },
        ],
      } as RequerimientoDto);

      (
        destinatarios.obtenerDestinatariosSinRespuestaDeRequerimiento as jest.Mock
      ).mockResolvedValue([]);

      const setImmediateSpy = jest
        .spyOn(global, 'setImmediate')
        .mockImplementation(
          (callback: (...args: unknown[]) => void, ...args: unknown[]) => {
            callback(...args);
            return 1 as unknown as NodeJS.Immediate;
          },
        );

      await service.enviarRecordatorioNoRespondidos(requerimientoId);

      await new Promise((resolve) => setTimeout(resolve, 10));

      expect(
        notif.enviarNotificacionRecordarResponderRequerimiento,
      ).not.toHaveBeenCalled();

      setImmediateSpy.mockRestore();
    });

    it('should batch notifications correctly', async () => {
      const mockDestinatarios = [
        { id: 'd1', interesadoId: 'int-1' } as DestinatarioDto,
        { id: 'd2', interesadoId: 'int-2' } as DestinatarioDto,
        { id: 'd3', interesadoId: 'int-3' } as DestinatarioDto,
      ];

      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue({
        ...mockReq,
        estado: EstadoEnum.PUBLICADO,
        plazos: [
          { version: 1, fechaVencimiento: new Date(Date.now() + 86400000) },
        ],
      } as RequerimientoDto);

      (
        destinatarios.obtenerDestinatariosSinRespuestaDeRequerimiento as jest.Mock
      ).mockResolvedValue(mockDestinatarios);

      (interesados.obtenerInteresadosPorIds as jest.Mock).mockResolvedValue([
        { id: 'int-1' },
        { id: 'int-2' },
        { id: 'int-3' },
      ]);

      (interesados.obtenerCorreosDeInteresados as jest.Mock).mockReturnValue([
        'test1@test.com',
        'test2@test.com',
        'test3@test.com',
      ]);

      (config.get as jest.Mock).mockReturnValue(2);

      (
        notif.enviarNotificacionRecordarResponderRequerimiento as jest.Mock
      ).mockResolvedValue(undefined);

      const setImmediateSpy = jest
        .spyOn(global, 'setImmediate')
        .mockImplementation(
          (callback: (...args: unknown[]) => void, ...args: unknown[]) => {
            callback(...args);
            return 1 as unknown as NodeJS.Immediate;
          },
        );

      await service.enviarRecordatorioNoRespondidos(requerimientoId);

      await new Promise((resolve) => setTimeout(resolve, 10));

      expect(
        notif.enviarNotificacionRecordarResponderRequerimiento,
      ).toHaveBeenCalledTimes(2);

      setImmediateSpy.mockRestore();
    });

    it('should handle error when sending notifications', async () => {
      const mockDestinatarios = [
        { id: 'd1', interesadoId: 'int-1' } as DestinatarioDto,
      ];

      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue({
        ...mockReq,
        estado: EstadoEnum.PUBLICADO,
        plazos: [
          { version: 1, fechaVencimiento: new Date(Date.now() + 86400000) },
        ],
      } as RequerimientoDto);

      (
        destinatarios.obtenerDestinatariosSinRespuestaDeRequerimiento as jest.Mock
      ).mockResolvedValue(mockDestinatarios);

      (interesados.obtenerInteresadosPorIds as jest.Mock).mockRejectedValue(
        new Error('Network error'),
      );

      const setImmediateSpy = jest
        .spyOn(global, 'setImmediate')
        .mockImplementation(
          (callback: (...args: unknown[]) => void, ...args: unknown[]) => {
            callback(...args);
            return 1 as unknown as NodeJS.Immediate;
          },
        );

      await service.enviarRecordatorioNoRespondidos(requerimientoId);

      await new Promise((resolve) => setTimeout(resolve, 10));

      expect(service['logger'].error).toHaveBeenCalled();

      setImmediateSpy.mockRestore();
    });
    it('uses the most recent plazo (line 1397) when notifying', async () => {
      const mockDestinatarios = [
        { id: 'd1', interesadoId: 'int-1' } as DestinatarioDto,
      ];
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue({
        ...(mockReq as unknown as RequerimientoDto),
        estado: EstadoEnum.PUBLICADO,
        plazos: [
          { version: 1, fechaVencimiento: new Date('2024-01-01') },
          { version: 5, fechaVencimiento: new Date('2024-05-01') },
          { version: 3, fechaVencimiento: new Date('2024-03-01') },
        ],
      } as RequerimientoDto);
      (
        destinatarios.obtenerDestinatariosSinRespuestaDeRequerimiento as jest.Mock
      ).mockResolvedValue(mockDestinatarios);
      (interesados.obtenerInteresadosPorIds as jest.Mock).mockResolvedValue([
        { id: 'int-1' },
      ]);
      (interesados.obtenerCorreosDeInteresados as jest.Mock).mockReturnValue([
        'a@a.com',
      ]);
      (config.get as jest.Mock).mockReturnValue(10);

      let capturedPlazoVersion: number | undefined;
      (
        notif.enviarNotificacionRecordarResponderRequerimiento as jest.Mock
      ).mockImplementation(
        (_correos: string[], _req: RequerimientoDto, plazo: PlazoDto) => {
          capturedPlazoVersion = plazo.version;
          return Promise.resolve();
        },
      );

      const setImmediateSpy = jest
        .spyOn(global, 'setImmediate')
        .mockImplementation(
          (callback: (...args: unknown[]) => void, ...args: unknown[]) => {
            callback(...args);
            return 1 as unknown as NodeJS.Immediate;
          },
        );

      await service.enviarRecordatorioNoRespondidos(requerimientoId);
      await new Promise((resolve) => setTimeout(resolve, 10));
      setImmediateSpy.mockRestore();

      expect(capturedPlazoVersion).toBe(5);
    });
  });

  describe('obtenerPlazoMasReciente (indirect via enviarRecordatorioNoRespondidos)', () => {
    it('logs error when plazos is undefined', async () => {
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue({
        ...mockReq,
        estado: EstadoEnum.PUBLICADO,
        plazos: undefined,
      } as RequerimientoDto);

      (
        destinatarios.obtenerDestinatariosSinRespuestaDeRequerimiento as jest.Mock
      ).mockResolvedValue([
        { id: 'd1', interesadoId: 'int-1' } as DestinatarioDto,
      ]);

      const setImmediateSpy = jest
        .spyOn(global, 'setImmediate')
        .mockImplementation(
          (callback: (...args: unknown[]) => void, ...args: unknown[]) => {
            callback(...args);
            return 1 as unknown as NodeJS.Immediate;
          },
        );

      await service.enviarRecordatorioNoRespondidos(requerimientoId);
      await new Promise((resolve) => setTimeout(resolve, 10));
      setImmediateSpy.mockRestore();

      expect(service['logger'].error).toHaveBeenCalled();
    });

    it('logs error when plazos is empty array', async () => {
      jest.spyOn(service, 'obtenerRequerimiento').mockResolvedValue({
        ...mockReq,
        estado: EstadoEnum.PUBLICADO,
        plazos: [],
      } as RequerimientoDto);

      (
        destinatarios.obtenerDestinatariosSinRespuestaDeRequerimiento as jest.Mock
      ).mockResolvedValue([
        { id: 'd1', interesadoId: 'int-1' } as DestinatarioDto,
      ]);

      const setImmediateSpy = jest
        .spyOn(global, 'setImmediate')
        .mockImplementation(
          (callback: (...args: unknown[]) => void, ...args: unknown[]) => {
            callback(...args);
            return 1 as unknown as NodeJS.Immediate;
          },
        );

      await service.enviarRecordatorioNoRespondidos(requerimientoId);
      await new Promise((resolve) => setTimeout(resolve, 10));
      setImmediateSpy.mockRestore();

      expect(service['logger'].error).toHaveBeenCalled();
    });
  });

  describe('obtenerRequerimientos - coordinator user', () => {
    const coordinatorUser: UserInfoDto = {
      sub: 'sub',
      nickname: 'coord',
      name: 'Coordinator',
      claims: [],
      preferred_username: 'coord',
      given_name: 'Coord',
      email: 'coord@coordinador.cl',
    };

    it('should not filter by interesado for coordinator', async () => {
      const qb = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        innerJoin: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
      } as unknown as SelectQueryBuilder<RequerimientoEntity>;
      (repository.createQueryBuilder as jest.Mock).mockReturnValue(qb);
      (pagination.paginate as jest.Mock).mockResolvedValue({
        data: [],
        meta: {},
      });

      await service.obtenerRequerimientos(
        {
          pagina: 1,
          limite: 10,
          fechaInicio: new Date('2024-01-01'),
          fechaFin: new Date('2024-12-31'),
        } as ObtenerRequerimientosQueryDto,
        coordinatorUser,
      );

      expect(qb.leftJoinAndSelect).not.toHaveBeenCalledWith(
        'requerimiento.destinatarios',
        'destinatario',
      );
    });

    it('should validate estados for VISUALIZAR action (coordinator)', async () => {
      await expect(
        service.obtenerRequerimientos(
          {
            pagina: 1,
            limite: 10,
            fechaInicio: new Date('2024-01-01'),
            fechaFin: new Date('2024-12-31'),
            accion: AccionEnum.VISUALIZAR,
            estados: [EstadoEnum.BORRADOR],
          } as ObtenerRequerimientosQueryDto,
          coordinatorUser,
        ),
      ).rejects.toThrow(
        'Solo se pueden obtener requerimientos en estados PUBLICADO o CERRADO',
      );
    });

    it('should get estadisticas for coordinator when requested', async () => {
      const qb = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        innerJoin: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
      } as unknown as SelectQueryBuilder<RequerimientoEntity>;
      (repository.createQueryBuilder as jest.Mock).mockReturnValue(qb);
      (pagination.paginate as jest.Mock).mockResolvedValue({
        data: [{ id: 'r1', plazos: [{ version: 1 }] }],
        meta: {},
      });

      const statsQb = {
        select: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        innerJoin: jest.fn().mockReturnThis(),
        leftJoin: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        groupBy: jest.fn().mockReturnThis(),
        getRawMany: jest
          .fn()
          .mockResolvedValue([{ id: 'r1', total: '10', respondidos: '5' }]),
      };
      (repository.createQueryBuilder as jest.Mock)
        .mockReturnValueOnce(qb)
        .mockReturnValueOnce(statsQb);

      await service.obtenerRequerimientos(
        {
          pagina: 1,
          limite: 10,
          fechaInicio: new Date('2024-01-01'),
          fechaFin: new Date('2024-12-31'),
          estadisticas: true,
        } as ObtenerRequerimientosQueryDto,
        coordinatorUser,
      );

      expect(statsQb.getRawMany).toHaveBeenCalled();
    });

    it('should handle empty stats results', async () => {
      const qb = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        innerJoin: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
      } as unknown as SelectQueryBuilder<RequerimientoEntity>;
      (repository.createQueryBuilder as jest.Mock).mockReturnValue(qb);
      (pagination.paginate as jest.Mock).mockResolvedValue({
        data: [{ id: 'r1', plazos: [{ version: 1 }] }],
        meta: {},
      });

      const statsQb = {
        select: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        innerJoin: jest.fn().mockReturnThis(),
        leftJoin: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        groupBy: jest.fn().mockReturnThis(),
        getRawMany: jest.fn().mockResolvedValue([]),
      };
      (repository.createQueryBuilder as jest.Mock)
        .mockReturnValueOnce(qb)
        .mockReturnValueOnce(statsQb);

      const result = await service.obtenerRequerimientos(
        {
          pagina: 1,
          limite: 10,
          fechaInicio: new Date('2024-01-01'),
          fechaFin: new Date('2024-12-31'),
          estadisticas: true,
        } as ObtenerRequerimientosQueryDto,
        coordinatorUser,
      );

      expect(result.data[0].total).toBe(0);
      expect(result.data[0].respondidos).toBe(0);
      expect(result.data[0].pendientes).toBe(0);
    });
  });

  describe('obtenerSugerencias - coordinator user', () => {
    const coordinatorUser: UserInfoDto = {
      sub: 'sub',
      nickname: 'coord',
      name: 'Coordinator',
      claims: [],
      preferred_username: 'coord',
      given_name: 'Coord',
      email: 'coord@coordinador.cl',
    };

    it('should not require interesadoId for coordinator', async () => {
      const qb = {
        select: jest.fn().mockReturnThis(),
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        innerJoin: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getRawMany: jest.fn().mockResolvedValue([]),
      } as unknown as SelectQueryBuilder<RequerimientoEntity>;
      (repository.createQueryBuilder as jest.Mock).mockReturnValue(qb);

      await service.obtenerSugerencias(
        {
          campo: 'titulo',
          valor: 'test',
          limite: 10,
          fechaInicio: new Date('2024-01-01'),
          fechaFin: new Date('2024-12-31'),
        } as ObtenerSugerenciasQueryDto,
        coordinatorUser,
      );

      expect(qb.leftJoinAndSelect).not.toHaveBeenCalledWith(
        'requerimiento.destinatarios',
        'destinatario',
      );
    });

    it('should not require interesadoId validation for coordinator', async () => {
      const qb = {
        select: jest.fn().mockReturnThis(),
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        innerJoin: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getRawMany: jest.fn().mockResolvedValue([]),
      } as unknown as SelectQueryBuilder<RequerimientoEntity>;
      (repository.createQueryBuilder as jest.Mock).mockReturnValue(qb);

      await expect(
        service.obtenerSugerencias(
          {
            campo: 'titulo',
            valor: 'test',
            limite: 10,
            fechaInicio: new Date('2024-01-01'),
            fechaFin: new Date('2024-12-31'),
          } as ObtenerSugerenciasQueryDto,
          coordinatorUser,
        ),
      ).resolves.toBeDefined();
    });
  });

  describe('validarObtenerRequerimientos - non-coordinator with estados', () => {
    it('should throw when non-coordinator provides invalid estado', async () => {
      await expect(
        service.obtenerRequerimientos(
          {
            pagina: 1,
            limite: 10,
            fechaInicio: new Date('2024-01-01'),
            fechaFin: new Date('2024-12-31'),
            interesadoId: 'int-1',
            estados: [EstadoEnum.BORRADOR],
          } as ObtenerRequerimientosQueryDto,
          testUser,
        ),
      ).rejects.toThrow(
        'Solo se pueden obtener requerimientos en estados PUBLICADO o CERRADO',
      );
    });
  });

  describe('obtenerRequerimiento with custom relations', () => {
    it('should use provided relations', async () => {
      repository.findOne.mockResolvedValue(
        mockReq as unknown as RequerimientoEntity,
      );

      const customRelations = { adjuntos: true };
      await service.obtenerRequerimiento(requerimientoId, customRelations);

      expect(repository.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          relations: customRelations,
        }),
      );
    });

    it('should use pessimistic_read lock when specified', async () => {
      repository.findOne.mockResolvedValue(
        mockReq as unknown as RequerimientoEntity,
      );

      await service.obtenerRequerimiento(
        requerimientoId,
        undefined,
        'pessimistic_read',
      );

      expect(repository.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          lock: { mode: 'pessimistic_read' },
        }),
      );
    });
  });
});
