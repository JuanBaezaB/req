import { Test, TestingModule } from '@nestjs/testing';
import { ActionEnum } from '../aws/storage/enum/action.enum';
import { TipoArchivoEnum } from '../aws/storage/enum/tipo-archivo.enum';
import { DestinatarioDto } from '../destinatarios/dto/destinatario.dto';
import { type RequestWithUserInfo } from '../guards/interfaces/request-with-user-info.interface';
import { UserInfoGuard } from '../guards/user-info.guard';
import { InteresadoDto } from '../interesados/dto/interesado.dto';
import { type PageMetadataDto } from '../pagination/dto/page-metadata.dto';
import { ObtenerDestinatariosDto } from './dto/obtener-destinatarios.dto';
import { ObtenerRequerimientosQueryDto } from './dto/obtener-requerimientos-query.dto';
import { ObtenerSugerenciasQueryDto } from './dto/obtener-sugerencias-query.dto';
import { ObtenerUrlQueryDto } from './dto/obtener-url-query.dto';
import { RequerimientoPageDto } from './dto/requerimiento-page.dto';
import { RequerimientoParcialDto } from './dto/requerimiento-parcial.dto';
import { RequerimientoDto } from './dto/requerimiento.dto';
import { SugerenciaDto } from './dto/sugerencia.dto';
import AccionEnum from './enum/accion.enum';
import CampoEnum from './enum/campo.enum';
import EstadoEnum from './enum/estado.enum';
import TipoRequerimientoEnum from './enum/tipo-requerimiento.enum';
import { RequerimientosController } from './requerimientos.controller';
import { RequerimientosService } from './requerimientos.service';

describe('RequerimientosController', () => {
  let controller: RequerimientosController;
  let service: RequerimientosService;
  const mockRequerimientosService: Pick<
    RequerimientosService,
    | 'crear'
    | 'actualizar'
    | 'eliminarRequerimiento'
    | 'publicarRequerimiento'
    | 'obtenerUrl'
    | 'obtenerSugerencias'
    | 'obtenerRequerimientos'
    | 'obtenerRequerimiento'
    | 'aplazarRequerimiento'
    | 'cerrarRequerimientos'
    | 'obtenerInteresados'
    | 'obtenerDestinatarios'
    | 'enviarRecordatorioNoRespondidos'
  > = {
    crear: jest.fn(),
    actualizar: jest.fn(),
    eliminarRequerimiento: jest.fn(),
    publicarRequerimiento: jest.fn(),
    obtenerUrl: jest.fn(),
    obtenerSugerencias: jest.fn(),
    obtenerRequerimientos: jest.fn(),
    obtenerRequerimiento: jest.fn(),
    aplazarRequerimiento: jest.fn(),
    cerrarRequerimientos: jest.fn(),
    obtenerInteresados: jest.fn(),
    obtenerDestinatarios: jest.fn(),
    enviarRecordatorioNoRespondidos: jest.fn(),
  };

  const mockUserInfo = {
    sub: 'test-sub',
    nickname: 'test-nickname',
    name: 'Test User',
    claims: [],
    preferred_username: 'test_user',
    given_name: 'Test',
    email: 'test@example.com',
  };

  const mockRequest: RequestWithUserInfo = {
    userInfo: mockUserInfo,
  } as RequestWithUserInfo;

  const requerimientoDto: RequerimientoDto = {
    id: 'uuid',
    titulo: 'Test',
    plazos: [],
    correlativo: 123,
    estado: EstadoEnum.BORRADOR,
    referencia: 'REF-001',
    solicitud: 'Solicitud de prueba',
    tipo: TipoRequerimientoEnum.CON_ARCHIVOS_ADJUNTOS,
    publicacion: null,
    vencimiento: new Date('2024-01-01'),
    destinatarios: [],
    adjuntos: [],
    formulario: null,
  };

  const requerimientoParcialDto: RequerimientoParcialDto = {
    titulo: 'Nuevo título',
    vencimiento: new Date('2024-12-31'),
  };

  const sugerenciaDto: SugerenciaDto = {
    correlativo: 123,
    titulo: 'Requerimiento de prueba',
  };

  const requerimientoPageDto: RequerimientoPageDto = {
    data: [requerimientoDto],
    metadata: {
      currentPage: 1,
      itemsPerPage: 10,
      totalItems: 1,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    } as PageMetadataDto,
  };

  const presignedUrlDto = {
    url: 'https://example.com/presigned-url',
  };

  const interesadoDto: InteresadoDto = {
    id: 'i1',
    correoTitular: 'juan@example.com',
  };

  const destinatarioDto: DestinatarioDto = {
    id: 'd1',
    interesadoId: 'i1',
    todoId: 't1',
    respondio: false,
    fechaRespuesta: null,
  } as DestinatarioDto;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [RequerimientosController],
      providers: [
        {
          provide: RequerimientosService,
          useValue: mockRequerimientosService,
        },
      ],
    })
      .overrideGuard(UserInfoGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<RequerimientosController>(RequerimientosController);
    service = module.get<RequerimientosService>(RequerimientosService);
  });

  beforeAll(() => {
    jest.clearAllMocks();
  });

  it('debería estar definido', () => {
    expect(controller).toBeDefined();
  });

  describe('crearRequerimiento', () => {
    it('debería crear un requerimiento', async () => {
      jest.spyOn(service, 'crear').mockResolvedValue(requerimientoDto);
      const result = await controller.crearRequerimiento(requerimientoDto);
      expect(result).toEqual(requerimientoDto);
      expect(service.crear).toHaveBeenCalledWith(requerimientoDto);
    });

    it('debería lanzar error si el servicio falla', async () => {
      jest.spyOn(service, 'crear').mockRejectedValue(new Error('error'));
      await expect(
        controller.crearRequerimiento(requerimientoDto),
      ).rejects.toThrow('error');
    });
  });

  describe('aplazarRequerimiento', () => {
    it('debería aplazar un requerimiento', async () => {
      jest
        .spyOn(service, 'aplazarRequerimiento')
        .mockResolvedValue(requerimientoDto);
      const result = await controller.aplazarRequerimiento(
        'uuid',
        requerimientoParcialDto,
      );
      expect(result).toEqual(requerimientoDto);
      expect(service.aplazarRequerimiento).toHaveBeenCalledWith(
        'uuid',
        requerimientoParcialDto,
      );
    });

    it('debería lanzar error si el servicio falla', async () => {
      jest
        .spyOn(service, 'aplazarRequerimiento')
        .mockRejectedValue(new Error('error'));
      await expect(
        controller.aplazarRequerimiento('uuid', requerimientoParcialDto),
      ).rejects.toThrow('error');
    });
  });

  describe('actualizarRequerimiento', () => {
    it('debería actualizar un requerimiento', async () => {
      jest.spyOn(service, 'actualizar').mockResolvedValue(requerimientoDto);
      const result = await controller.actualizarRequerimiento(
        'uuid',
        requerimientoDto,
      );
      expect(result).toEqual(requerimientoDto);
      expect(service.actualizar).toHaveBeenCalledWith('uuid', requerimientoDto);
    });

    it('debería lanzar error si el servicio falla', async () => {
      jest.spyOn(service, 'actualizar').mockRejectedValue(new Error('error'));
      await expect(
        controller.actualizarRequerimiento('uuid', requerimientoDto),
      ).rejects.toThrow('error');
    });
  });

  describe('eliminarRequerimiento', () => {
    it('debería eliminar un requerimiento', async () => {
      jest.spyOn(service, 'eliminarRequerimiento').mockResolvedValue(undefined);
      await expect(
        controller.eliminarRequerimiento('uuid'),
      ).resolves.toBeUndefined();
      expect(service.eliminarRequerimiento).toHaveBeenCalledWith('uuid');
    });

    it('debería lanzar error si el servicio falla', async () => {
      jest
        .spyOn(service, 'eliminarRequerimiento')
        .mockRejectedValue(new Error('error'));
      await expect(controller.eliminarRequerimiento('uuid')).rejects.toThrow(
        'error',
      );
    });
  });

  describe('publicarRequerimiento', () => {
    it('debería publicar un requerimiento', async () => {
      jest.spyOn(service, 'publicarRequerimiento').mockResolvedValue(undefined);
      await expect(
        controller.publicarRequerimiento('uuid', mockRequest),
      ).resolves.toBeUndefined();
      expect(service.publicarRequerimiento).toHaveBeenCalledWith(
        'uuid',
        mockRequest.userInfo,
      );
    });

    it('debería lanzar error si el servicio falla', async () => {
      jest
        .spyOn(service, 'publicarRequerimiento')
        .mockRejectedValue(new Error('error'));
      await expect(
        controller.publicarRequerimiento('uuid', mockRequest),
      ).rejects.toThrow('error');
    });
  });

  describe('obtenerUrl', () => {
    it('debería obtener una url para GET action', async () => {
      jest.spyOn(service, 'obtenerUrl').mockResolvedValue(presignedUrlDto);
      const dto: ObtenerUrlQueryDto = {
        action: ActionEnum.GET,
        tipo: TipoArchivoEnum.SOLICITUD,
        orden: 1,
      };
      const result = await controller.obtenerUrl('uuid', dto);
      expect(result).toEqual(presignedUrlDto);
      expect(service.obtenerUrl).toHaveBeenCalledWith('uuid', dto);
    });

    it('debería obtener una url para PUT action', async () => {
      jest.spyOn(service, 'obtenerUrl').mockResolvedValue(presignedUrlDto);
      const dto: ObtenerUrlQueryDto = {
        action: ActionEnum.PUT,
        tipo: TipoArchivoEnum.REQUERIMIENTO,
        orden: 1,
        archivo: 'test-file',
        extension: 'pdf',
      };
      const result = await controller.obtenerUrl('uuid', dto);
      expect(result).toEqual(presignedUrlDto);
      expect(service.obtenerUrl).toHaveBeenCalledWith('uuid', dto);
    });

    it('debería lanzar error si el servicio falla', async () => {
      jest.spyOn(service, 'obtenerUrl').mockRejectedValue(new Error('error'));
      const dto: ObtenerUrlQueryDto = {
        action: ActionEnum.GET,
        tipo: TipoArchivoEnum.SOLICITUD,
        orden: 1,
      };
      await expect(controller.obtenerUrl('uuid', dto)).rejects.toThrow('error');
    });
  });

  describe('obtenerSugerencias', () => {
    const sugerenciasQueryDto: ObtenerSugerenciasQueryDto = {
      campo: CampoEnum.CORRELATIVO,
      valor: '123',
      limite: 10,
      fechaInicio: new Date('2023-01-01'),
      fechaFin: new Date('2023-12-31'),
      accion: AccionEnum.ADMINISTADOR,
    };

    it('debería obtener sugerencias con campo correlativo', async () => {
      jest
        .spyOn(service, 'obtenerSugerencias')
        .mockResolvedValue([sugerenciaDto]);
      const result = await controller.obtenerSugerencias(
        sugerenciasQueryDto,
        mockRequest,
      );
      expect(result).toEqual([sugerenciaDto]);
      expect(service.obtenerSugerencias).toHaveBeenCalledWith(
        sugerenciasQueryDto,
        mockRequest.userInfo,
      );
    });

    it('debería obtener sugerencias con campo título', async () => {
      const tituloQueryDto: ObtenerSugerenciasQueryDto = {
        ...sugerenciasQueryDto,
        campo: CampoEnum.TITULO,
        valor: 'test',
        limite: 15,
      };
      jest
        .spyOn(service, 'obtenerSugerencias')
        .mockResolvedValue([sugerenciaDto]);
      const result = await controller.obtenerSugerencias(
        tituloQueryDto,
        mockRequest,
      );
      expect(result).toEqual([sugerenciaDto]);
      expect(service.obtenerSugerencias).toHaveBeenCalledWith(
        tituloQueryDto,
        mockRequest.userInfo,
      );
    });

    it('debería obtener sugerencias con límite personalizado', async () => {
      const limiteQueryDto: ObtenerSugerenciasQueryDto = {
        ...sugerenciasQueryDto,
        limite: 5,
      };
      jest
        .spyOn(service, 'obtenerSugerencias')
        .mockResolvedValue([sugerenciaDto]);
      const result = await controller.obtenerSugerencias(
        limiteQueryDto,
        mockRequest,
      );
      expect(result).toEqual([sugerenciaDto]);
      expect(service.obtenerSugerencias).toHaveBeenCalledWith(
        limiteQueryDto,
        mockRequest.userInfo,
      );
    });

    it('debería lanzar error si el servicio falla', async () => {
      jest
        .spyOn(service, 'obtenerSugerencias')
        .mockRejectedValue(new Error('error'));
      await expect(
        controller.obtenerSugerencias(sugerenciasQueryDto, mockRequest),
      ).rejects.toThrow('error');
    });
  });

  describe('obtenerRequerimientos', () => {
    const baseQueryDto: ObtenerRequerimientosQueryDto = {
      pagina: 1,
      limite: 10,
      fechaInicio: new Date('2021-01-01'),
      fechaFin: new Date('2021-12-31'),
      estadisticas: false,
      accion: AccionEnum.ADMINISTADOR,
    };

    it('debería obtener requerimientos con filtros básicos', async () => {
      jest
        .spyOn(service, 'obtenerRequerimientos')
        .mockResolvedValue(requerimientoPageDto);
      const dto: ObtenerRequerimientosQueryDto = {
        ...baseQueryDto,
        correlativo: 123,
        titulo: 'Requerimiento de prueba',
        estados: [EstadoEnum.PUBLICADO],
      };
      const result = await controller.obtenerRequerimientos(dto, mockRequest);
      expect(result).toEqual(requerimientoPageDto);
      expect(service.obtenerRequerimientos).toHaveBeenCalledWith(
        dto,
        mockRequest.userInfo,
      );
    });

    it('debería obtener requerimientos solo con correlativo', async () => {
      jest
        .spyOn(service, 'obtenerRequerimientos')
        .mockResolvedValue(requerimientoPageDto);
      const dto: ObtenerRequerimientosQueryDto = {
        ...baseQueryDto,
        correlativo: 123,
      };
      const result = await controller.obtenerRequerimientos(dto, mockRequest);
      expect(result).toEqual(requerimientoPageDto);
      expect(service.obtenerRequerimientos).toHaveBeenCalledWith(
        dto,
        mockRequest.userInfo,
      );
    });

    it('debería obtener requerimientos solo con título', async () => {
      jest
        .spyOn(service, 'obtenerRequerimientos')
        .mockResolvedValue(requerimientoPageDto);
      const dto: ObtenerRequerimientosQueryDto = {
        ...baseQueryDto,
        titulo: 'Test',
      };
      const result = await controller.obtenerRequerimientos(dto, mockRequest);
      expect(result).toEqual(requerimientoPageDto);
      expect(service.obtenerRequerimientos).toHaveBeenCalledWith(
        dto,
        mockRequest.userInfo,
      );
    });

    it('debería obtener requerimientos solo con estados', async () => {
      jest
        .spyOn(service, 'obtenerRequerimientos')
        .mockResolvedValue(requerimientoPageDto);
      const dto: ObtenerRequerimientosQueryDto = {
        ...baseQueryDto,
        estados: [EstadoEnum.BORRADOR],
      };
      const result = await controller.obtenerRequerimientos(dto, mockRequest);
      expect(result).toEqual(requerimientoPageDto);
      expect(service.obtenerRequerimientos).toHaveBeenCalledWith(
        dto,
        mockRequest.userInfo,
      );
    });

    it('debería obtener requerimientos con múltiples estados', async () => {
      jest
        .spyOn(service, 'obtenerRequerimientos')
        .mockResolvedValue(requerimientoPageDto);
      const dto: ObtenerRequerimientosQueryDto = {
        ...baseQueryDto,
        estados: [EstadoEnum.BORRADOR, EstadoEnum.PUBLICADO],
      };
      const result = await controller.obtenerRequerimientos(dto, mockRequest);
      expect(result).toEqual(requerimientoPageDto);
      expect(service.obtenerRequerimientos).toHaveBeenCalledWith(
        dto,
        mockRequest.userInfo,
      );
    });

    it('debería obtener requerimientos con estadísticas habilitadas', async () => {
      jest
        .spyOn(service, 'obtenerRequerimientos')
        .mockResolvedValue(requerimientoPageDto);
      const dto: ObtenerRequerimientosQueryDto = {
        ...baseQueryDto,
        estadisticas: true,
      };
      const result = await controller.obtenerRequerimientos(dto, mockRequest);
      expect(result).toEqual(requerimientoPageDto);
      expect(service.obtenerRequerimientos).toHaveBeenCalledWith(
        dto,
        mockRequest.userInfo,
      );
    });

    it('debería lanzar error si el servicio falla', async () => {
      jest
        .spyOn(service, 'obtenerRequerimientos')
        .mockRejectedValue(new Error('error'));
      await expect(
        controller.obtenerRequerimientos(baseQueryDto, mockRequest),
      ).rejects.toThrow('error');
    });
  });

  describe('obtenerRequerimiento', () => {
    it('debería obtener un requerimiento por ID', async () => {
      jest
        .spyOn(service, 'obtenerRequerimiento')
        .mockResolvedValue(requerimientoDto);
      const result = await controller.obtenerRequerimiento('uuid');
      expect(result).toEqual(requerimientoDto);
      expect(service.obtenerRequerimiento).toHaveBeenCalledWith('uuid');
    });

    it('debería lanzar error si el servicio falla', async () => {
      jest
        .spyOn(service, 'obtenerRequerimiento')
        .mockRejectedValue(new Error('error'));
      await expect(controller.obtenerRequerimiento('uuid')).rejects.toThrow(
        'error',
      );
    });
  });

  describe('cerrarRequerimientos', () => {
    it('debería cerrar requerimientos', async () => {
      jest.spyOn(service, 'cerrarRequerimientos').mockResolvedValue(undefined);
      await expect(controller.cerrarRequerimientos()).resolves.toBeUndefined();
      expect(service.cerrarRequerimientos).toHaveBeenCalled();
    });

    it('debería lanzar error si el servicio falla', async () => {
      jest
        .spyOn(service, 'cerrarRequerimientos')
        .mockRejectedValue(new Error('error'));
      await expect(controller.cerrarRequerimientos()).rejects.toThrow('error');
    });
  });

  describe('obtenerInteresados', () => {
    it('debería obtener interesados por ID', async () => {
      const interesados: InteresadoDto[] = [interesadoDto];
      jest.spyOn(service, 'obtenerInteresados').mockResolvedValue(interesados);
      const result = await controller.obtenerInteresados('uuid');
      expect(result).toEqual(interesados);
      expect(service.obtenerInteresados).toHaveBeenCalledWith('uuid');
    });

    it('debería lanzar error si el servicio falla', async () => {
      jest
        .spyOn(service, 'obtenerInteresados')
        .mockRejectedValue(new Error('error'));
      await expect(controller.obtenerInteresados('uuid')).rejects.toThrow(
        'error',
      );
    });
  });

  describe('obtenerDestinatarios', () => {
    const obtenerDestinatariosDto: ObtenerDestinatariosDto = {
      fechaInicio: new Date('2023-01-01'),
      fechaFin: new Date('2023-12-31'),
      interesados: [],
    };

    it('debería obtener destinatarios con filtros de fecha', async () => {
      const destinatarios: DestinatarioDto[] = [destinatarioDto];
      jest
        .spyOn(service, 'obtenerDestinatarios')
        .mockResolvedValue(destinatarios);
      const result = await controller.obtenerDestinatarios(
        'uuid',
        obtenerDestinatariosDto,
      );
      expect(result).toEqual(destinatarios);
      expect(service.obtenerDestinatarios).toHaveBeenCalledWith(
        'uuid',
        obtenerDestinatariosDto,
      );
    });

    it('debería obtener destinatarios con interesados específicos', async () => {
      const destinatarios: DestinatarioDto[] = [destinatarioDto];
      const dtoConInteresados: ObtenerDestinatariosDto = {
        fechaInicio: new Date('2023-01-01'),
        fechaFin: new Date('2023-12-31'),
        interesados: [interesadoDto],
      };
      jest
        .spyOn(service, 'obtenerDestinatarios')
        .mockResolvedValue(destinatarios);
      const result = await controller.obtenerDestinatarios(
        'uuid',
        dtoConInteresados,
      );
      expect(result).toEqual(destinatarios);
      expect(service.obtenerDestinatarios).toHaveBeenCalledWith(
        'uuid',
        dtoConInteresados,
      );
    });

    it('debería lanzar error si el servicio falla', async () => {
      jest
        .spyOn(service, 'obtenerDestinatarios')
        .mockRejectedValue(new Error('error'));
      await expect(
        controller.obtenerDestinatarios('uuid', obtenerDestinatariosDto),
      ).rejects.toThrow('error');
    });
  });

  describe('enviarRecordatorioNoRespondidos', () => {
    it('debería enviar recordatorio', async () => {
      jest
        .spyOn(service, 'enviarRecordatorioNoRespondidos')
        .mockResolvedValue(undefined);
      await expect(
        controller.enviarRecordatorioNoRespondidos('uuid'),
      ).resolves.toBeUndefined();
      expect(service.enviarRecordatorioNoRespondidos).toHaveBeenCalledWith(
        'uuid',
      );
    });

    it('debería lanzar error si el servicio falla', async () => {
      jest
        .spyOn(service, 'enviarRecordatorioNoRespondidos')
        .mockRejectedValue(new Error('error'));
      await expect(
        controller.enviarRecordatorioNoRespondidos('uuid'),
      ).rejects.toThrow('error');
    });
  });

  describe('Edge cases and error scenarios', () => {
    it('debería manejar errores de validación en crearRequerimiento', async () => {
      const validationError = new Error('Validation failed');
      jest.spyOn(service, 'crear').mockRejectedValue(validationError);
      await expect(
        controller.crearRequerimiento(requerimientoDto),
      ).rejects.toThrow('Validation failed');
    });

    it('debería manejar errores de base de datos en actualizarRequerimiento', async () => {
      const dbError = new Error('Database connection failed');
      jest.spyOn(service, 'actualizar').mockRejectedValue(dbError);
      await expect(
        controller.actualizarRequerimiento('uuid', requerimientoDto),
      ).rejects.toThrow('Database connection failed');
    });

    it('debería manejar errores de autorización en publicarRequerimiento', async () => {
      const authError = new Error('Unauthorized');
      jest.spyOn(service, 'publicarRequerimiento').mockRejectedValue(authError);
      await expect(
        controller.publicarRequerimiento('uuid', mockRequest),
      ).rejects.toThrow('Unauthorized');
    });

    it('debería manejar errores de red en obtenerUrl', async () => {
      const networkError = new Error('Network timeout');
      jest.spyOn(service, 'obtenerUrl').mockRejectedValue(networkError);
      const dto: ObtenerUrlQueryDto = {
        action: ActionEnum.GET,
        tipo: TipoArchivoEnum.SOLICITUD,
        orden: 1,
      };
      await expect(controller.obtenerUrl('uuid', dto)).rejects.toThrow(
        'Network timeout',
      );
    });

    it('debería manejar errores de permisos en obtenerSugerencias', async () => {
      const permissionError = new Error('Insufficient permissions');
      jest
        .spyOn(service, 'obtenerSugerencias')
        .mockRejectedValue(permissionError);
      const dto: ObtenerSugerenciasQueryDto = {
        campo: CampoEnum.CORRELATIVO,
        valor: '123',
        limite: 10,
        fechaInicio: new Date('2023-01-01'),
        fechaFin: new Date('2023-12-31'),
        accion: AccionEnum.ADMINISTADOR,
      };
      await expect(
        controller.obtenerSugerencias(dto, mockRequest),
      ).rejects.toThrow('Insufficient permissions');
    });

    it('debería manejar errores de paginación en obtenerRequerimientos', async () => {
      const paginationError = new Error('Invalid pagination parameters');
      jest
        .spyOn(service, 'obtenerRequerimientos')
        .mockRejectedValue(paginationError);
      const dto: ObtenerRequerimientosQueryDto = {
        pagina: 1,
        limite: 10,
        fechaInicio: new Date('2021-01-01'),
        fechaFin: new Date('2021-12-31'),
        estadisticas: false,
        accion: AccionEnum.ADMINISTADOR,
      };
      await expect(
        controller.obtenerRequerimientos(dto, mockRequest),
      ).rejects.toThrow('Invalid pagination parameters');
    });

    it('debería manejar errores de recurso no encontrado en obtenerRequerimiento', async () => {
      const notFoundError = new Error('Requerimiento not found');
      jest
        .spyOn(service, 'obtenerRequerimiento')
        .mockRejectedValue(notFoundError);
      await expect(controller.obtenerRequerimiento('uuid')).rejects.toThrow(
        'Requerimiento not found',
      );
    });

    it('debería manejar errores de sistema en cerrarRequerimientos', async () => {
      const systemError = new Error('System maintenance');
      jest
        .spyOn(service, 'cerrarRequerimientos')
        .mockRejectedValue(systemError);
      await expect(controller.cerrarRequerimientos()).rejects.toThrow(
        'System maintenance',
      );
    });

    it('debería manejar errores de datos en obtenerInteresados', async () => {
      const dataError = new Error('Data corruption detected');
      jest.spyOn(service, 'obtenerInteresados').mockRejectedValue(dataError);
      await expect(controller.obtenerInteresados('uuid')).rejects.toThrow(
        'Data corruption detected',
      );
    });

    it('debería manejar errores de filtros en obtenerDestinatarios', async () => {
      const filterError = new Error('Invalid filter parameters');
      jest
        .spyOn(service, 'obtenerDestinatarios')
        .mockRejectedValue(filterError);
      const dto: ObtenerDestinatariosDto = {
        fechaInicio: new Date('2023-01-01'),
        fechaFin: new Date('2023-12-31'),
        interesados: [],
      };
      await expect(
        controller.obtenerDestinatarios('uuid', dto),
      ).rejects.toThrow('Invalid filter parameters');
    });

    it('debería manejar errores de notificación en enviarRecordatorioNoRespondidos', async () => {
      const notificationError = new Error('Notification service unavailable');
      jest
        .spyOn(service, 'enviarRecordatorioNoRespondidos')
        .mockRejectedValue(notificationError);
      await expect(
        controller.enviarRecordatorioNoRespondidos('uuid'),
      ).rejects.toThrow('Notification service unavailable');
    });
  });
});
