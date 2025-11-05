import { HttpService } from '@nestjs/axios';
import { Test, TestingModule } from '@nestjs/testing';
import { AxiosResponse } from 'axios';
import { of, throwError } from 'rxjs';
import { AuditoriasService } from '../auditorias/auditorias.service';
import { EnvironmentService } from '../config/environment.service';
import { LoggerService } from '../logger/logger.service';
import { RequerimientoDto } from '../requerimientos/dto/requerimiento.dto';
import { AuthResponseDto } from './dto/auth-response.dto';
import { NotificacionDto } from './dto/notificacion.dto';
import { TipoNotificacionEnum } from './enum/tipo-notification.enum';
import { NotificationStrategyFactory } from './factories/notificacion.factory';
import { NotificacionesService } from './notificaciones.service';
import {
  NotificacionStrategy,
  NotificationPayload,
} from './strategies/notificacion-strategy';

const mockRequerimiento: RequerimientoDto = {
  id: 'requerimiento-1',
  correlativo: 123,
  titulo: 'Título del requerimiento',
  referencia: 'REF-123',
  solicitud: 'Solicitud de prueba',
  norma: 'Norma de prueba',
  subNorma: 'Sub norma de prueba',
  publicacion: new Date(2024, 0, 15),
  plazos: [
    {
      id: 'plazo-1',
      version: 1,
      fechaVencimiento: new Date(2024, 1, 15),
    },
  ],
};

const mockNotificacion: NotificacionDto = {
  emails: ['test@example.com'],
  template_id: 'template-123',
  app_uuid: 'app-uuid-123',
  substitutions: {
    '-subject-': ['Asunto del requerimiento 123'],
    '-numero_requerimiento-': ['123'],
    '-titulo_requerimiento-': ['Título del requerimiento'],
    '-fecha_publicacion_requerimiento-': ['15/01/2024'],
    '-fecha_vencimiento_requerimiento-': ['15/02/2024'],
  },
};

const mockAuthResponse = {
  data: {
    access_token: 'mock-access-token',
  },
} as unknown as AxiosResponse<AuthResponseDto>;

const mockNotificacionResponse = {
  data: {
    message: 'Notificación enviada correctamente',
  },
} as unknown as AxiosResponse<{ message: string }>;

const mockHttpService = () => ({
  post: jest.fn(),
});

describe('NotificacionesService', () => {
  let service: NotificacionesService;
  let httpService: jest.Mocked<HttpService>;
  let configService: jest.Mocked<EnvironmentService>;
  let loggerService: jest.Mocked<LoggerService>;
  let auditoriasService: jest.Mocked<AuditoriasService>;
  let notificationStrategyFactory: jest.Mocked<NotificationStrategyFactory>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificacionesService,
        {
          provide: HttpService,
          useFactory: mockHttpService,
        },
        {
          provide: EnvironmentService,
          useValue: {
            get: jest.fn(),
          },
        },
        {
          provide: LoggerService,
          useValue: {
            info: jest.fn(),
            error: jest.fn(),
          },
        },
        {
          provide: AuditoriasService,
          useValue: {
            crear: jest.fn(),
          },
        },
        {
          provide: NotificationStrategyFactory,
          useValue: {
            getStrategy: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<NotificacionesService>(NotificacionesService);
    httpService = module.get(HttpService);
    configService = module.get(EnvironmentService);
    loggerService = module.get(LoggerService);
    auditoriasService = module.get(AuditoriasService);
    notificationStrategyFactory = module.get(NotificationStrategyFactory);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('enviarNotificacion', () => {
    it('should return access token from auth endpoint', async () => {
      configService.get
        .mockReturnValueOnce('https://auth.example.com/token')
        .mockReturnValueOnce('client-id')
        .mockReturnValueOnce('client-secret')
        .mockReturnValueOnce('client_credentials')
        .mockReturnValueOnce('https://notify.example.com/api');

      jest
        .spyOn(httpService, 'post')
        .mockReturnValueOnce(of(mockAuthResponse))
        .mockReturnValueOnce(of(mockNotificacionResponse));

      const result = await service.enviarNotificacion(
        mockNotificacion,
        mockRequerimiento,
      );

      expect(result).toBeUndefined();

      // assert second POST called with Authorization header
      expect(httpService.post).toHaveBeenNthCalledWith(
        2,
        'https://notify.example.com/api',
        mockNotificacion,
        { headers: { Authorization: 'Bearer mock-access-token' } },
      );

      // assert auditoria created
      expect(auditoriasService.crear).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'requerimientos@coordinador.cl',
          parentId: mockRequerimiento.id,
        }),
      );
    });

    it('should log error when sending notification fails', async () => {
      configService.get
        .mockReturnValueOnce('https://auth.example.com/token')
        .mockReturnValueOnce('client-id')
        .mockReturnValueOnce('client-secret')
        .mockReturnValueOnce('client_credentials')
        .mockReturnValueOnce('https://notify.example.com/api');

      jest
        .spyOn(httpService, 'post')
        .mockReturnValueOnce(of(mockAuthResponse))
        .mockReturnValueOnce(throwError(() => new Error('Network error')));

      const result = await service.enviarNotificacion(
        mockNotificacion,
        mockRequerimiento,
      );

      expect(result).toBeUndefined();
      expect(loggerService.error).toHaveBeenCalledWith(
        'Error al enviar notificacion para el requerimiento 123',
        expect.any(Error),
      );

      // auditoria se crea incluso en error
      expect(auditoriasService.crear).toHaveBeenCalledWith(
        expect.objectContaining({ parentId: mockRequerimiento.id }),
      );
    });

    it('should handle AxiosError branch and log response details', async () => {
      configService.get
        .mockReturnValueOnce('https://auth.example.com/token')
        .mockReturnValueOnce('client-id')
        .mockReturnValueOnce('client-secret')
        .mockReturnValueOnce('client_credentials')
        .mockReturnValueOnce('https://notify.example.com/api');

      const { AxiosError } = jest.requireActual('axios');
      const axiosError = new AxiosError('Axios error');
      axiosError.response = {
        status: 500,
        data: { message: 'fail' },
        statusText: 'Internal Server Error',
        headers: {},
      };

      jest
        .spyOn(httpService, 'post')
        .mockReturnValueOnce(of(mockAuthResponse))
        .mockReturnValueOnce(
          throwError(() => axiosError), // Ya es del tipo AxiosError, no necesita cast
        );

      await expect(
        service.enviarNotificacion(mockNotificacion, mockRequerimiento),
      ).resolves.toBeUndefined();

      expect(loggerService.error).toHaveBeenCalledWith(
        'Error al enviar notificacion para el requerimiento 123',
        expect.any(Error),
      );
    });
  });

  describe('enviarNotificacionPublicarRequerimiento', () => {
    it('should build DTO with correct substitutions and call enviarNotificacion', async () => {
      const emails = ['test@example.com'];
      const expectedDto: NotificacionDto = {
        emails,
        template_id: 'template-123',
        app_uuid: 'app-uuid-123',
        substitutions: {
          '-subject-': ['Asunto del requerimiento 123'],
          '-numero_requerimiento-': ['123'],
          '-titulo_requerimiento-': ['Título del requerimiento'],
          '-fecha_publicacion_requerimiento-': ['15/01/2024'],
          '-fecha_vencimiento_requerimiento-': ['15/02/2024'],
        },
      };

      const mockStrategy = {
        buildDto: jest.fn().mockResolvedValue(expectedDto),
      };

      notificationStrategyFactory.getStrategy.mockReturnValue(
        mockStrategy as unknown as NotificacionStrategy<NotificationPayload>,
      );

      const enviarSpy = jest
        .spyOn(service, 'enviarNotificacion')
        .mockResolvedValue();

      await service.enviarNotificacionPublicarRequerimiento(
        emails,
        mockRequerimiento,
        mockRequerimiento.plazos[0],
      );

      expect(notificationStrategyFactory.getStrategy).toHaveBeenCalledWith(
        TipoNotificacionEnum.PUBLICAR_REQUERIMIENTO,
      );
      expect(mockStrategy.buildDto).toHaveBeenCalledWith({
        emails,
        requerimiento: mockRequerimiento,
        plazo: mockRequerimiento.plazos[0],
      });
      expect(enviarSpy).toHaveBeenCalledTimes(1);
      const [dtoArg, reqArg] = enviarSpy.mock.calls[0];
      expect(reqArg).toBe(mockRequerimiento);
      expect(dtoArg).toEqual(expectedDto);
    });

    it('should replicate substitutions per email when multiples are provided', async () => {
      const emails = ['test@example.com', 'test2@example.com'];
      const expectedDto: NotificacionDto = {
        emails,
        template_id: 'template-123',
        app_uuid: 'app-uuid-123',
        substitutions: {
          '-subject-': [
            'Asunto del requerimiento 123',
            'Asunto del requerimiento 123',
          ],
          '-numero_requerimiento-': ['123', '123'],
          '-titulo_requerimiento-': [
            'Título del requerimiento',
            'Título del requerimiento',
          ],
          '-fecha_publicacion_requerimiento-': ['15/01/2024', '15/01/2024'],
          '-fecha_vencimiento_requerimiento-': ['15/02/2024', '15/02/2024'],
        },
      };

      const mockStrategy = {
        buildDto: jest.fn().mockResolvedValue(expectedDto),
      };

      notificationStrategyFactory.getStrategy.mockReturnValue(
        mockStrategy as unknown as NotificacionStrategy<NotificationPayload>,
      );

      const enviarSpy = jest
        .spyOn(service, 'enviarNotificacion')
        .mockResolvedValue();

      await service.enviarNotificacionPublicarRequerimiento(
        emails,
        mockRequerimiento,
        mockRequerimiento.plazos[0],
      );

      const [dtoArg] = enviarSpy.mock.calls[0];
      expect(dtoArg.emails).toEqual(emails);
      expect(dtoArg.substitutions['-subject-']).toEqual([
        'Asunto del requerimiento 123',
        'Asunto del requerimiento 123',
      ]);
      expect(dtoArg.substitutions['-numero_requerimiento-']).toEqual([
        '123',
        '123',
      ]);
      expect(dtoArg.substitutions['-titulo_requerimiento-']).toEqual([
        'Título del requerimiento',
        'Título del requerimiento',
      ]);
      expect(dtoArg.substitutions['-fecha_publicacion_requerimiento-']).toEqual(
        ['15/01/2024', '15/01/2024'],
      );
      expect(dtoArg.substitutions['-fecha_vencimiento_requerimiento-']).toEqual(
        ['15/02/2024', '15/02/2024'],
      );
    });
  });

  describe('enviarNotificacionAplazarRequerimiento', () => {
    it('should build DTO with aplazar template and call enviarNotificacion', async () => {
      const emails = ['aplazar@example.com'];
      const expectedDto: NotificacionDto = {
        emails,
        template_id: 'template-aplazar-999',
        app_uuid: 'app-uuid-123',
        substitutions: {
          '-subject-': ['Asunto aplazar 123'],
          '-numero_requerimiento-': ['123'],
          '-titulo_requerimiento-': ['Título del requerimiento'],
          '-fecha_publicacion_requerimiento-': ['15/01/2024'],
          '-fecha_vencimiento_requerimiento-': ['15/02/2024'],
        },
      };

      const mockStrategy = {
        buildDto: jest.fn().mockResolvedValue(expectedDto),
      };

      notificationStrategyFactory.getStrategy.mockReturnValue(
        mockStrategy as unknown as NotificacionStrategy<NotificationPayload>,
      );

      const enviarSpy = jest
        .spyOn(service, 'enviarNotificacion')
        .mockResolvedValue();

      await service.enviarNotificacionAplazarRequerimiento(
        emails,
        mockRequerimiento,
        mockRequerimiento.plazos[0],
      );

      expect(notificationStrategyFactory.getStrategy).toHaveBeenCalledWith(
        TipoNotificacionEnum.APLAZAR_REQUERIMIENTO,
      );
      expect(mockStrategy.buildDto).toHaveBeenCalledWith({
        emails,
        requerimiento: mockRequerimiento,
        plazo: mockRequerimiento.plazos[0],
      });
      expect(enviarSpy).toHaveBeenCalledTimes(1);
      const [dtoArg] = enviarSpy.mock.calls[0];
      expect(dtoArg.template_id).toBe('template-aplazar-999');
      expect(dtoArg.substitutions['-subject-']).toEqual(['Asunto aplazar 123']);
      expect(dtoArg.app_uuid).toBe('app-uuid-123');
    });
  });

  describe('enviarNotificacionRecordarResponderRequerimiento', () => {
    it('should build DTO with recordar template and call enviarNotificacion', async () => {
      const emails = ['recordar@example.com'];
      const expectedDto: NotificacionDto = {
        emails,
        template_id: 'template-recordar-123',
        app_uuid: 'app-uuid-123',
        substitutions: {
          '-subject-': ['Recordar responder 123'],
          '-numero_requerimiento-': ['123'],
          '-titulo_requerimiento-': ['Título del requerimiento'],
          '-fecha_publicacion_requerimiento-': ['15/01/2024'],
          '-fecha_vencimiento_requerimiento-': ['15/02/2024'],
        },
      };
      const mockStrategy = {
        buildDto: jest.fn().mockResolvedValue(expectedDto),
      };

      notificationStrategyFactory.getStrategy.mockReturnValue(
        mockStrategy as unknown as NotificacionStrategy<NotificationPayload>,
      );

      const enviarSpy = jest
        .spyOn(service, 'enviarNotificacion')
        .mockResolvedValue();

      await service.enviarNotificacionRecordarResponderRequerimiento(
        emails,
        mockRequerimiento,
        mockRequerimiento.plazos[0],
      );

      expect(notificationStrategyFactory.getStrategy).toHaveBeenCalledWith(
        TipoNotificacionEnum.RECORDAR_RESPONDER_REQUERIMIENTO,
      );
      expect(mockStrategy.buildDto).toHaveBeenCalledWith({
        emails,
        requerimiento: mockRequerimiento,
        plazo: mockRequerimiento.plazos[0],
      });
      expect(enviarSpy).toHaveBeenCalledTimes(1);
      const [dtoArg] = enviarSpy.mock.calls[0];
      expect(dtoArg.template_id).toBe('template-recordar-123');
      expect(dtoArg.substitutions['-subject-']).toEqual([
        'Recordar responder 123',
      ]);
      expect(dtoArg.app_uuid).toBe('app-uuid-123');
    });
  });
});
